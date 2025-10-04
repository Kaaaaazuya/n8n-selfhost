import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as ses from 'aws-cdk-lib/aws-ses';
import * as sesActions from 'aws-cdk-lib/aws-ses-actions';
import * as ssm from 'aws-cdk-lib/aws-ssm';
import { Construct } from 'constructs';

export interface N8nStackProps extends cdk.StackProps {
  domainName?: string;
  enableEmailReceiving?: boolean;
  domainParameterName?: string;
}

export class N8nStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: N8nStackProps) {
    super(scope, id, props);

    const enableEmailReceiving = props?.enableEmailReceiving ?? false;
    const domainParameterName = props?.domainParameterName || '/n8n/domain-name';
    
    // Get domain name from SSM Parameter Store if email receiving is enabled
    let domainName = props?.domainName;
    if (enableEmailReceiving && !domainName) {
      try {
        domainName = ssm.StringParameter.valueForStringParameter(this, domainParameterName);
      } catch (error) {
        throw new Error(`Domain name not found in SSM Parameter Store at ${domainParameterName}. Please create the parameter first.`);
      }
    }
    
    // Email address is always tech@domain
    const emailAddress = domainName ? `tech@${domainName}` : undefined;

    // VPC (Single AZ for cost optimization)
    const vpc = new ec2.Vpc(this, 'N8nVpc', {
      maxAzs: 1,
      natGateways: 0, // No NAT Gateway needed
      subnetConfiguration: [
        {
          cidrMask: 24,
          name: 'Public',
          subnetType: ec2.SubnetType.PUBLIC,
        },
      ],
    });

    // Security Group for EC2
    const securityGroup = new ec2.SecurityGroup(this, 'N8nSecurityGroup', {
      vpc,
      description: 'Security group for n8n EC2 instance',
      allowAllOutbound: true,
    });

    securityGroup.addIngressRule(
      ec2.Peer.anyIpv4(),
      ec2.Port.tcp(80),
      'Allow HTTP access'
    );

    securityGroup.addIngressRule(
      ec2.Peer.anyIpv4(),
      ec2.Port.tcp(22),
      'Allow SSH access'
    );

    // Email receiving S3 bucket (conditional)
    let emailBucket: s3.Bucket | undefined;
    if (enableEmailReceiving && domainName) {
      emailBucket = new s3.Bucket(this, 'EmailBucket', {
        bucketName: `${domainName.replace(/\./g, '-')}-n8n-emails`,
        encryption: s3.BucketEncryption.S3_MANAGED,
        versioned: true,
        lifecycleRules: [
          {
            id: 'DeleteOldEmails',
            enabled: true,
            expiration: cdk.Duration.days(30),
          },
        ],
        blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      });
    }

    // IAM Role for EC2 with Bedrock and S3 access
    const ec2PolicyStatements = [
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'bedrock:InvokeModel',
          'bedrock:InvokeModelWithResponseStream',
          'bedrock:ListFoundationModels',
          'bedrock:GetFoundationModel',
        ],
        resources: ['*'],
        conditions: {
          StringEquals: {
            'aws:RequestedRegion': 'us-east-1',
          },
        },
      }),
    ];

    // Add S3 permissions if email receiving is enabled
    if (enableEmailReceiving && emailBucket) {
      ec2PolicyStatements.push(
        new iam.PolicyStatement({
          effect: iam.Effect.ALLOW,
          actions: ['s3:GetObject', 's3:ListBucket'],
          resources: [
            emailBucket.bucketArn,
            `${emailBucket.bucketArn}/*`,
          ],
        })
      );
    }

    const ec2Role = new iam.Role(this, 'N8nEC2Role', {
      assumedBy: new iam.ServicePrincipal('ec2.amazonaws.com'),
      inlinePolicies: {
        N8nPermissions: new iam.PolicyDocument({
          statements: ec2PolicyStatements,
        }),
      },
    });

    const instanceProfile = new iam.InstanceProfile(this, 'N8nInstanceProfile', {
      role: ec2Role,
    });

    // n8n admin credentials
    const n8nSecret = new secretsmanager.Secret(this, 'N8nAdminSecret', {
      generateSecretString: {
        secretStringTemplate: JSON.stringify({
          N8N_BASIC_AUTH_USER: 'admin',
        }),
        generateStringKey: 'N8N_BASIC_AUTH_PASSWORD',
        excludeCharacters: '"@/\\',
        passwordLength: 32,
      },
    });

    const encryptionKeySecret = new secretsmanager.Secret(this, 'N8nEncryptionKey', {
      generateSecretString: {
        passwordLength: 64,
        excludeCharacters: '"@/\\',
      },
    });

    n8nSecret.grantRead(ec2Role);
    encryptionKeySecret.grantRead(ec2Role);

    // SES Configuration (conditional)
    if (enableEmailReceiving && domainName && emailBucket) {
      // S3 Bucket Policy for SES
      emailBucket.addToResourcePolicy(
        new iam.PolicyStatement({
          sid: 'AllowSESPuts',
          effect: iam.Effect.ALLOW,
          principals: [new iam.ServicePrincipal('ses.amazonaws.com')],
          actions: ['s3:PutObject'],
          resources: [`${emailBucket.bucketArn}/*`],
          conditions: {
            StringEquals: {
              'aws:Referer': this.account,
            },
          },
        })
      );

      // SES Receipt Rule Set
      const ruleSet = new ses.ReceiptRuleSet(this, 'EmailRuleSet', {
        receiptRuleSetName: 'n8n-email-rules',
      });

      // SES Receipt Rule
      new ses.ReceiptRule(this, 'EmailRule', {
        ruleSet,
        recipients: [emailAddress!],
        actions: [
          new sesActions.S3({
            bucket: emailBucket,
            objectKeyPrefix: 'emails/',
          }),
        ],
      });
    }

    // User Data script for EC2
    const userData = ec2.UserData.forLinux();
    userData.addCommands(
      'yum update -y',
      'yum install -y docker',
      'systemctl start docker',
      'systemctl enable docker',
      'usermod -a -G docker ec2-user',
      'curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose',
      'chmod +x /usr/local/bin/docker-compose',
      'mkdir -p /home/ec2-user/n8n-data',
      'chown ec2-user:ec2-user /home/ec2-user/n8n-data',
      `cat > /home/ec2-user/docker-compose.yml << 'EOF'
version: '3.8'
services:
  n8n:
    image: n8nio/n8n:latest
    restart: always
    ports:
      - "80:5678"
    environment:
      - DB_TYPE=sqlite
      - DB_SQLITE_DATABASE=/home/node/.n8n/database.sqlite
      - N8N_PORT=5678
      - N8N_PROTOCOL=http
      - NODE_ENV=production
      - GENERIC_TIMEZONE=Asia/Tokyo
      - AWS_DEFAULT_REGION=${this.region}
      - N8N_BASIC_AUTH_ACTIVE=true
      - N8N_SECURE_COOKIE=false
    volumes:
      - /home/ec2-user/n8n-data:/home/node/.n8n
EOF`,
      'chown ec2-user:ec2-user /home/ec2-user/docker-compose.yml',
      'cd /home/ec2-user && /usr/local/bin/docker-compose up -d'
    );

    // EC2 Instance
    const instance = new ec2.Instance(this, 'N8nInstance', {
      vpc,
      instanceType: ec2.InstanceType.of(ec2.InstanceClass.T3, ec2.InstanceSize.MICRO),
      machineImage: ec2.MachineImage.latestAmazonLinux2(),
      securityGroup,
      userData,
      role: ec2Role,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PUBLIC,
      },
    });

    // Outputs
    new cdk.CfnOutput(this, 'InstancePublicIP', {
      value: instance.instancePublicIp,
      description: 'n8n Application URL (http://IP)',
    });

    new cdk.CfnOutput(this, 'N8nAdminCredentials', {
      value: n8nSecret.secretArn,
      description: 'n8n Admin Credentials Secret ARN',
    });

    new cdk.CfnOutput(this, 'SSHCommand', {
      value: `ssh -i your-key.pem ec2-user@${instance.instancePublicIp}`,
      description: 'SSH command to connect to the instance',
    });

    // Email system outputs (conditional)
    if (enableEmailReceiving && emailBucket && domainName) {
      new cdk.CfnOutput(this, 'EmailBucketName', {
        value: emailBucket.bucketName,
        description: 'S3 bucket for email storage',
      });

      new cdk.CfnOutput(this, 'MXRecord', {
        value: `10 inbound-smtp.${this.region}.amazonaws.com`,
        description: 'MX record to add to your domain DNS',
      });

      new cdk.CfnOutput(this, 'EmailSetupInstructions', {
        value: `Add MX record: 10 inbound-smtp.${this.region}.amazonaws.com`,
        description: 'DNS setup instructions for email receiving',
      });

      new cdk.CfnOutput(this, 'EmailAddress', {
        value: emailAddress!,
        description: 'Email address that will receive messages',
      });
    }
  }
}
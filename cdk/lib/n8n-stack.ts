import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';

export class N8nStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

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

    // IAM Role for EC2 with Bedrock access
    const ec2Role = new iam.Role(this, 'N8nEC2Role', {
      assumedBy: new iam.ServicePrincipal('ec2.amazonaws.com'),
      inlinePolicies: {
        BedrockCrossRegionAccess: new iam.PolicyDocument({
          statements: [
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
          ],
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
      // EBS volume setup with data migration
      'if ! file -s /dev/xvdf | grep -q "ext4 filesystem"; then mkfs -t ext4 /dev/xvdf; fi',
      'mkdir -p /data',
      'mount /dev/xvdf /data',
      'echo "/dev/xvdf /data ext4 defaults,nofail 0 2" >> /etc/fstab',
      'mkdir -p /data/n8n',
      // Migrate existing data if present
      'if [ -d "/home/ec2-user/n8n-data" ] && [ -n "$(ls -A /home/ec2-user/n8n-data)" ]; then rsync -av /home/ec2-user/n8n-data/ /data/n8n/; fi',
      'chown -R ec2-user:ec2-user /data/n8n',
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
      - AWS_DEFAULT_REGION=us-east-1
      - N8N_BASIC_AUTH_ACTIVE=true
      - N8N_SECURE_COOKIE=false
    volumes:
      - /data/n8n:/home/node/.n8n
EOF`,
      'chown ec2-user:ec2-user /home/ec2-user/docker-compose.yml',
      'cd /home/ec2-user && /usr/local/bin/docker-compose up -d'
    );

    // EC2 Instance with persistent EBS volume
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
      blockDevices: [
        {
          deviceName: '/dev/xvdf',
          volume: ec2.BlockDeviceVolume.ebs(10, {
            volumeType: ec2.EbsDeviceVolumeType.GP3,
            deleteOnTermination: false,
          }),
        },
      ],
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
  }
}
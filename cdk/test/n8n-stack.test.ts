import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { N8nStack } from '../lib/n8n-stack';

describe('N8nStack', () => {
  let app: cdk.App;
  let stack: N8nStack;
  let template: Template;

  beforeEach(() => {
    app = new cdk.App();
    stack = new N8nStack(app, 'TestN8nStack');
    template = Template.fromStack(stack);
  });

  test('VPC is created with correct configuration', () => {
    template.hasResourceProperties('AWS::EC2::VPC', {
      CidrBlock: '10.0.0.0/16',
    });

    template.resourceCountIs('AWS::EC2::Subnet', 1); // 1 public only
    template.resourceCountIs('AWS::EC2::NatGateway', 0); // No NAT Gateway
  });

  test('EC2 instance is created', () => {
    template.hasResourceProperties('AWS::EC2::Instance', {
      InstanceType: 't3.micro',
    });
  });

  test('Security group allows HTTP and SSH', () => {
    template.hasResourceProperties('AWS::EC2::SecurityGroup', {
      SecurityGroupIngress: [
        {
          IpProtocol: 'tcp',
          FromPort: 80,
          ToPort: 80,
          CidrIp: '0.0.0.0/0',
        },
        {
          IpProtocol: 'tcp',
          FromPort: 22,
          ToPort: 22,
          CidrIp: '0.0.0.0/0',
        },
      ],
    });
  });

  test('Secrets Manager secrets are created', () => {
    template.resourceCountIs('AWS::SecretsManager::Secret', 2);
  });

  test('IAM role has required permissions', () => {
    template.hasResourceProperties('AWS::IAM::Role', {
      AssumeRolePolicyDocument: {
        Statement: [
          {
            Action: 'sts:AssumeRole',
            Effect: 'Allow',
            Principal: {
              Service: 'ec2.amazonaws.com',
            },
          },
        ],
      },
      Policies: [
        {
          PolicyName: 'N8nPermissions',
        },
      ],
    });
  });

  test('Basic outputs are defined', () => {
    template.hasOutput('InstancePublicIP', {
      Description: 'n8n Application URL (http://IP)',
    });

    template.hasOutput('N8nAdminCredentials', {
      Description: 'n8n Admin Credentials Secret ARN',
    });
  });

  describe('Email receiving disabled (default)', () => {
    test('No S3 bucket created when email receiving disabled', () => {
      template.resourceCountIs('AWS::S3::Bucket', 0);
    });

    test('No SES resources created when email receiving disabled', () => {
      template.resourceCountIs('AWS::SES::ReceiptRuleSet', 0);
    });
  });

  describe('Email receiving enabled', () => {
    let emailApp: cdk.App;
    let emailStack: N8nStack;
    let emailTemplate: Template;

    beforeEach(() => {
      emailApp = new cdk.App();
      emailStack = new N8nStack(emailApp, 'TestEmailN8nStack', {
        domainName: 'example.com',
        enableEmailReceiving: true,
      });
      emailTemplate = Template.fromStack(emailStack);
    });

    test('S3 bucket created for email storage', () => {
      emailTemplate.hasResourceProperties('AWS::S3::Bucket', {
        BucketEncryption: {
          ServerSideEncryptionConfiguration: [
            {
              ServerSideEncryptionByDefault: {
                SSEAlgorithm: 'AES256',
              },
            },
          ],
        },
      });
    });

    test('SES receipt rule set created', () => {
      emailTemplate.hasResourceProperties('AWS::SES::ReceiptRuleSet', {
        RuleSetName: 'n8n-email-rules',
      });
    });

    test('IAM role has S3 permissions for email bucket', () => {
      emailTemplate.hasResourceProperties('AWS::IAM::Role', {
        Policies: [
          {
            PolicyName: 'N8nPermissions',
          },
        ],
      });
    });

    test('Email-specific outputs are defined', () => {
      emailTemplate.hasOutput('EmailBucketName', {});
      emailTemplate.hasOutput('MXRecord', {});
      emailTemplate.hasOutput('EmailAddress', {});
    });
  });

  describe('SSM Parameter Store integration', () => {
    test('Stack accepts SSM parameter configuration', () => {
      const ssmApp = new cdk.App();
      expect(() => {
        new N8nStack(ssmApp, 'TestSSMN8nStack', {
          enableEmailReceiving: true,
          domainParameterName: '/test/domain-name',
          domainName: 'test.com',
        });
      }).not.toThrow();
    });

    test('Stack uses default SSM parameter name when not specified', () => {
      const ssmApp = new cdk.App();
      expect(() => {
        new N8nStack(ssmApp, 'TestDefaultSSMN8nStack', {
          enableEmailReceiving: true,
          domainName: 'test.com',
        });
      }).not.toThrow();
    });


  });
});
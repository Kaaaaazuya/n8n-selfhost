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

  test('IAM role has Bedrock permissions', () => {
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
          PolicyName: 'BedrockCrossRegionAccess',
        },
      ],
    });
  });

  test('Outputs are defined', () => {
    template.hasOutput('InstancePublicIP', {
      Description: 'n8n Application URL (http://IP)',
    });

    template.hasOutput('N8nAdminCredentials', {
      Description: 'n8n Admin Credentials Secret ARN',
    });
  });
});
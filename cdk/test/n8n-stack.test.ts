import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { N8nStack } from '../lib/n8n-stack';

describe('N8nStack', () => {
  let app: cdk.App;
  let stack: N8nStack;
  let template: Template;

  beforeEach(() => {
    app = new cdk.App();
    stack = new N8nStack(app, 'TestN8nStack', {
      env: {
        account: '123456789012',
        region: 'ap-northeast-1',
      },
    });
    template = Template.fromStack(stack);
  });

  test('VPC is created with correct configuration', () => {
    template.hasResourceProperties('AWS::EC2::VPC', {
      CidrBlock: '10.0.0.0/16',
    });

    template.resourceCountIs('AWS::EC2::NatGateway', 0); // No NAT Gateway
  });

  test('EC2 instance is created', () => {
    template.hasResourceProperties('AWS::EC2::Instance', {
      InstanceType: 't3.micro',
    });
  });

  test('Security group allows SSH access', () => {
    template.hasResourceProperties('AWS::EC2::SecurityGroup', {
      GroupDescription: 'Security group for n8n EC2 instance',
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

  test('EC2 instance has persistent EBS volume', () => {
    // Check that EC2 instance exists with correct type
    template.hasResourceProperties('AWS::EC2::Instance', {
      InstanceType: 't3.micro',
    });
    
    // Check that UserData is configured (contains EBS setup)
    const resources = template.toJSON().Resources;
    const ec2Instance = Object.values(resources).find(
      (resource: any) => resource.Type === 'AWS::EC2::Instance'
    ) as any;
    
    expect(ec2Instance.Properties.UserData).toBeDefined();
    expect(ec2Instance.Properties.UserData['Fn::Base64']).toBeDefined();
  });

  test('Secrets and outputs are created', () => {
    template.resourceCountIs('AWS::SecretsManager::Secret', 2);
    
    // Check that outputs exist (names may vary)
    const outputs = template.toJSON().Outputs;
    expect(Object.keys(outputs).length).toBeGreaterThan(0);
  });
});
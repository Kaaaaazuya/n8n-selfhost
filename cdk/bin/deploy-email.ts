#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { N8nStack } from '../lib/n8n-stack';

const app = new cdk.App();

// Get domain parameter name from context or use default
const domainParameterName = app.node.tryGetContext('domainParameterName') || '/n8n/domain-name';

new N8nStack(app, 'N8nEmailStack', {
  enableEmailReceiving: true,
  domainParameterName,
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION || 'ap-northeast-1',
  },
});
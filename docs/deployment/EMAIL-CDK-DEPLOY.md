# CDK Email System Deployment Guide

## 🚀 Quick Deploy

### Basic n8n (No Email)
```bash
cd cdk
npm install && npm test
npx cdk deploy
```

### n8n + Email Receiving
```bash
cd cdk
npm install && npm test
npx cdk deploy -c domainName=your-domain.com N8nEmailStack
```

## 📋 Prerequisites

- AWS CLI configured
- Domain name registered
- CDK bootstrapped in target region

## 🔧 Deployment Options

### Option 1: Context Parameter
```bash
npx cdk deploy -c domainName=example.com N8nEmailStack
```

### Option 2: Environment Variable
```bash
DOMAIN_NAME=example.com npx cdk deploy N8nEmailStack
```

### Option 3: Basic Stack (No Email)
```bash
npx cdk deploy N8nStack
```

## 📊 Stack Outputs

### Basic Stack
- **InstancePublicIP**: n8n application URL
- **N8nAdminCredentials**: Secret ARN for admin credentials
- **SSHCommand**: SSH connection command

### Email Stack (Additional)
- **EmailBucketName**: S3 bucket for email storage
- **MXRecord**: MX record value for DNS
- **EmailSetupInstructions**: DNS setup guide

## 🔍 Post-Deployment Steps

### 1. Get Admin Credentials
```bash
aws secretsmanager get-secret-value --secret-id <N8nAdminCredentials-ARN>
```

### 2. Access n8n
```bash
# Open browser to:
http://<InstancePublicIP>
```

### 3. Configure DNS (Email Stack Only)
Add MX record to your domain:
```
Type: MX
Name: your-domain.com
Value: 10 inbound-smtp.ap-northeast-1.amazonaws.com
TTL: 300
```

### 4. Verify SES Domain (Email Stack Only)
```bash
# Check domain verification status
aws ses get-identity-verification-attributes --region ap-northeast-1 --identities your-domain.com

# Get DKIM records
aws ses get-identity-dkim-attributes --region ap-northeast-1 --identities your-domain.com
```

## 🧪 Testing Email Reception

### 1. Send Test Email
```bash
echo "Test email body" | mail -s "Test Subject" test@your-domain.com
```

### 2. Check S3 Bucket
```bash
aws s3 ls s3://<EmailBucketName>/emails/ --recursive
```

### 3. Configure n8n S3 Trigger
1. Add S3 Trigger node in n8n
2. Configure:
   - Bucket: `<EmailBucketName>`
   - Region: `ap-northeast-1`
   - Prefix: `emails/`
   - Poll Interval: 30 seconds

## 🔧 Troubleshooting

### Domain Verification Issues
```bash
# Check verification status
aws ses get-identity-verification-attributes --region ap-northeast-1 --identities your-domain.com

# Resend verification email
aws ses verify-domain-identity --region ap-northeast-1 --domain your-domain.com
```

### Email Not Received
1. Check MX record propagation: `dig MX your-domain.com`
2. Verify SES receipt rules: `aws ses describe-receipt-rule-set --region ap-northeast-1 --rule-set-name n8n-email-rules`
3. Check S3 bucket permissions

### n8n Access Issues
1. Check security group rules
2. Verify EC2 instance status
3. Check Docker container logs:
   ```bash
   ssh -i your-key.pem ec2-user@<InstancePublicIP>
   docker logs n8n_n8n_1
   ```

## 💰 Cost Estimation

### Basic Stack
- EC2 t3.micro: ~$8-10/month
- EBS storage: ~$1-2/month
- **Total**: ~$10-12/month

### Email Stack (Additional)
- SES receiving: $0.10/1,000 emails
- S3 storage: $0.023/GB
- **Additional**: ~$1-3/month (1,000 emails)

## 🔄 Updates and Maintenance

### Update Stack
```bash
cd cdk
npm run build
npx cdk diff
npx cdk deploy
```

### Clean Up
```bash
# Delete stack
npx cdk destroy

# Clean up S3 bucket (if needed)
aws s3 rm s3://<EmailBucketName> --recursive
aws s3 rb s3://<EmailBucketName>
```

## 🔒 Security Best Practices

1. **Rotate Secrets**: Regularly rotate n8n admin credentials
2. **Update AMI**: Keep EC2 AMI updated
3. **Monitor Logs**: Enable CloudWatch logging
4. **Backup Data**: Regular n8n data backups
5. **Network Security**: Restrict SSH access to known IPs

## 📚 Next Steps

1. Configure n8n workflows
2. Set up email processing automation
3. Implement monitoring and alerting
4. Configure backup strategies
5. Scale as needed
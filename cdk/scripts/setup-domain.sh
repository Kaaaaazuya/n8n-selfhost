#!/bin/bash

# SSM Parameter Store setup script for domain name

set -e

DOMAIN_NAME=""
PARAMETER_NAME="/n8n/domain-name"
REGION="ap-northeast-1"

# Parse command line arguments
while [[ $# -gt 0 ]]; do
  case $1 in
    -d|--domain)
      DOMAIN_NAME="$2"
      shift 2
      ;;
    -p|--parameter)
      PARAMETER_NAME="$2"
      shift 2
      ;;
    -r|--region)
      REGION="$2"
      shift 2
      ;;
    -h|--help)
      echo "Usage: $0 -d DOMAIN_NAME [-p PARAMETER_NAME] [-r REGION]"
      echo ""
      echo "Options:"
      echo "  -d, --domain      Domain name (required)"
      echo "  -p, --parameter   SSM parameter name (default: /n8n/domain-name)"
      echo "  -r, --region      AWS region (default: ap-northeast-1)"
      echo "  -h, --help        Show this help message"
      echo ""
      echo "Example:"
      echo "  $0 -d example.com"
      echo "  $0 -d example.com -p /my-app/domain"
      echo ""
      echo "Note: Email address will be automatically set to tech@DOMAIN_NAME"
      exit 0
      ;;
    *)
      echo "Unknown option $1"
      exit 1
      ;;
  esac
done

# Validate required parameters
if [[ -z "$DOMAIN_NAME" ]]; then
  echo "Error: Domain name is required"
  echo "Usage: $0 -d DOMAIN_NAME [-p PARAMETER_NAME] [-r REGION]"
  exit 1
fi

EMAIL_ADDRESS="tech@$DOMAIN_NAME"

echo "Setting up SSM Parameter Store..."
echo "Domain: $DOMAIN_NAME"
echo "Email: $EMAIL_ADDRESS (automatically configured)"
echo "Parameter: $PARAMETER_NAME"
echo "Region: $REGION"
echo ""

# Check if parameter already exists
if aws ssm get-parameter --name "$PARAMETER_NAME" --region "$REGION" >/dev/null 2>&1; then
  echo "Parameter $PARAMETER_NAME already exists."
  CURRENT_VALUE=$(aws ssm get-parameter --name "$PARAMETER_NAME" --region "$REGION" --query 'Parameter.Value' --output text)
  echo "Current value: $CURRENT_VALUE"
  
  if [[ "$CURRENT_VALUE" == "$DOMAIN_NAME" ]]; then
    echo "Domain name is already set correctly."
    echo "Email address will be: $EMAIL_ADDRESS"
    exit 0
  fi
  
  read -p "Do you want to update it to $DOMAIN_NAME? (y/N): " -n 1 -r
  echo
  if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "Aborted."
    exit 0
  fi
  
  # Update existing parameter
  aws ssm put-parameter \
    --name "$PARAMETER_NAME" \
    --value "$DOMAIN_NAME" \
    --type "String" \
    --overwrite \
    --region "$REGION" \
    --description "Domain name for n8n email receiving system"
  
  echo "✅ Parameter updated successfully!"
else
  # Create new parameter
  aws ssm put-parameter \
    --name "$PARAMETER_NAME" \
    --value "$DOMAIN_NAME" \
    --type "String" \
    --region "$REGION" \
    --description "Domain name for n8n email receiving system"
  
  echo "✅ Parameter created successfully!"
fi

echo ""
echo "You can now deploy the email stack:"
echo "  cd cdk && npm run deploy:email"
echo ""
echo "Or with custom parameter name:"
echo "  npx cdk deploy -c domainParameterName=$PARAMETER_NAME N8nEmailStack"
echo ""
echo "Email will be received at: $EMAIL_ADDRESS"
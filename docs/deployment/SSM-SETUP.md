# SSM Parameter Store Setup Guide

## 📋 Overview

ドメイン名をSSM Parameter Storeに事前登録し、CDKデプロイ時に自動取得する方式に変更しました。

## 🚀 Quick Setup

### 1. ドメイン名をSSMに登録
```bash
cd cdk
./scripts/setup-domain.sh -d your-domain.com
```

### 2. メール機能付きデプロイ
```bash
npm run deploy:email
```

## 🔧 Detailed Setup

### SSM Parameter作成
```bash
# デフォルトパラメータ名で作成
./scripts/setup-domain.sh -d example.com

# カスタムパラメータ名で作成
./scripts/setup-domain.sh -d example.com -p /my-app/domain-name

# 異なるリージョンで作成
./scripts/setup-domain.sh -d example.com -r us-west-2
```

### 手動でSSM Parameter作成
```bash
aws ssm put-parameter \
  --name "/n8n/domain-name" \
  --value "your-domain.com" \
  --type "String" \
  --region "ap-northeast-1" \
  --description "Domain name for n8n email receiving system"
```

## 📊 デプロイオプション

### Option 1: デフォルトパラメータ使用
```bash
# SSMパラメータ: /n8n/domain-name
npm run deploy:email
```

### Option 2: カスタムパラメータ使用
```bash
# カスタムパラメータ名指定
npx cdk deploy -c domainParameterName=/my-app/domain N8nEmailStack
```

### Option 3: 直接ドメイン指定（従来方式）
```bash
# SSMを使わず直接指定
npx cdk deploy -c domainName=example.com N8nEmailStack
```

## 🔍 Parameter確認

### 現在の値確認
```bash
aws ssm get-parameter --name "/n8n/domain-name" --region ap-northeast-1
```

### Parameter一覧表示
```bash
aws ssm get-parameters-by-path --path "/n8n" --region ap-northeast-1
```

### Parameter更新
```bash
aws ssm put-parameter \
  --name "/n8n/domain-name" \
  --value "new-domain.com" \
  --type "String" \
  --overwrite \
  --region "ap-northeast-1"
```

## 🧪 テスト

### SSM Parameter存在確認
```bash
# Parameter存在チェック
if aws ssm get-parameter --name "/n8n/domain-name" --region ap-northeast-1 >/dev/null 2>&1; then
  echo "Parameter exists"
else
  echo "Parameter not found"
fi
```

### CDKテスト実行
```bash
cd cdk
npm test
```

## 🔒 セキュリティ

### IAM権限
CDKデプロイ時に必要な権限：
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "ssm:GetParameter",
        "ssm:GetParameters"
      ],
      "Resource": "arn:aws:ssm:*:*:parameter/n8n/*"
    }
  ]
}
```

### Parameter暗号化（オプション）
```bash
# SecureString型で暗号化保存
aws ssm put-parameter \
  --name "/n8n/domain-name" \
  --value "your-domain.com" \
  --type "SecureString" \
  --region "ap-northeast-1"
```

## 🚨 トラブルシューティング

### Parameter not found エラー
```bash
# Parameter存在確認
aws ssm describe-parameters --region ap-northeast-1 --filters "Key=Name,Values=/n8n/domain-name"

# Parameter作成
./scripts/setup-domain.sh -d your-domain.com
```

### 権限エラー
```bash
# 現在のIAM権限確認
aws sts get-caller-identity

# SSMアクセス権限テスト
aws ssm get-parameter --name "/n8n/domain-name" --region ap-northeast-1
```

### リージョン不一致
```bash
# 正しいリージョンでParameter作成
./scripts/setup-domain.sh -d your-domain.com -r ap-northeast-1
```

## 📚 スクリプトヘルプ

```bash
./scripts/setup-domain.sh --help
```

出力例：
```
Usage: ./scripts/setup-domain.sh -d DOMAIN_NAME [-p PARAMETER_NAME] [-r REGION]

Options:
  -d, --domain      Domain name (required)
  -p, --parameter   SSM parameter name (default: /n8n/domain-name)
  -r, --region      AWS region (default: ap-northeast-1)
  -h, --help        Show this help message

Example:
  ./scripts/setup-domain.sh -d example.com
  ./scripts/setup-domain.sh -d example.com -p /my-app/domain
```

## 🔄 Migration from Direct Domain

既存の直接ドメイン指定からSSM方式への移行：

### 1. 現在のドメイン確認
```bash
# 既存スタックの出力確認
aws cloudformation describe-stacks --stack-name N8nEmailStack --query 'Stacks[0].Outputs'
```

### 2. SSMにドメイン登録
```bash
./scripts/setup-domain.sh -d <existing-domain>
```

### 3. スタック再デプロイ
```bash
npm run deploy:email
```

## 💡 Best Practices

1. **Parameter命名**: 階層的な命名規則使用（/app/env/parameter）
2. **リージョン統一**: デプロイリージョンとParameter保存リージョンを統一
3. **バックアップ**: 重要なParameterは定期的にバックアップ
4. **アクセス制御**: 最小権限の原則でIAM権限設定
5. **監査**: Parameter変更履歴の監視設定
# AWS認証情報設定ガイド

## 前提条件

1. AWSアカウントの作成
2. IAMユーザーまたはSSO設定
3. AWS CLI v2のインストール

## 設定方法

### 方法1: AWS CLI設定（推奨）

```bash
# AWS CLIで対話的に設定
aws configure

# 入力項目
AWS Access Key ID: YOUR_ACCESS_KEY_ID
AWS Secret Access Key: YOUR_SECRET_ACCESS_KEY
Default region name: ap-northeast-1
Default output format: json
```

### 方法2: 環境変数

```bash
# .envファイルに追加
export AWS_ACCESS_KEY_ID=YOUR_ACCESS_KEY_ID
export AWS_SECRET_ACCESS_KEY=YOUR_SECRET_ACCESS_KEY
export AWS_DEFAULT_REGION=ap-northeast-1
export CDK_DEFAULT_ACCOUNT=123456789012

# 環境変数を読み込み
source .env
```

### 方法3: AWS SSO（企業利用推奨）

```bash
# SSO設定
aws configure sso

# 入力項目
SSO start URL: https://your-org.awsapps.com/start
SSO region: ap-northeast-1
Account ID: 123456789012
Role name: AdministratorAccess
CLI default client Region: ap-northeast-1
CLI default output format: json

# ログイン
aws sso login
```

## 必要なIAM権限

### 最小権限セット
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "cloudformation:*",
        "ec2:*",
        "ecs:*",
        "rds:*",
        "elasticloadbalancing:*",
        "elasticfilesystem:*",
        "secretsmanager:*",
        "ecr:*",
        "iam:*",
        "logs:*",
        "bedrock:*"
      ],
      "Resource": "*"
    }
  ]
}
```

### 管理者権限（簡単設定）
```
AdministratorAccess (AWS管理ポリシー)
```

## 設定確認

```bash
# 認証情報確認
aws sts get-caller-identity

# リージョン確認
aws configure get region

# CDK Bootstrap確認
aws cloudformation describe-stacks --stack-name CDKToolkit --region ap-northeast-1
```

## トラブルシューティング

### 認証エラー
```bash
# 認証情報を再設定
aws configure

# プロファイル確認
aws configure list
```

### リージョンエラー
```bash
# リージョン設定確認
aws configure get region

# 環境変数確認
echo $AWS_DEFAULT_REGION
```

### CDK Bootstrap未実行
```bash
# Bootstrap実行
npx cdk bootstrap aws://ACCOUNT-NUMBER/ap-northeast-1
```

## セキュリティベストプラクティス

1. **アクセスキーの定期ローテーション**
2. **最小権限の原則**
3. **MFA有効化**
4. **AWS SSOの利用**
5. **認証情報のハードコード禁止**

## 次のステップ

1. 認証情報設定完了
2. `cd cdk && npm install`
3. `npx cdk bootstrap`
4. `npx cdk deploy`
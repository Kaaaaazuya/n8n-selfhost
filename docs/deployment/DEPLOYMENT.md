# n8n CDK デプロイメントガイド

## 環境変数とSecrets Manager

### 自動生成される認証情報

1. **n8n管理者認証情報** (`N8nAdminSecret`)
   - `N8N_BASIC_AUTH_USER`: admin
   - `N8N_BASIC_AUTH_PASSWORD`: 自動生成（32文字）

2. **暗号化キー** (`N8nEncryptionKey`)
   - `N8N_ENCRYPTION_KEY`: 自動生成（64文字）

### 環境変数の設定

以下の環境変数がDocker Composeで自動設定されます：

```bash
# データベース設定
DB_TYPE=sqlite
DB_SQLITE_DATABASE=/home/node/.n8n/database.sqlite

# n8n設定
N8N_PORT=5678
N8N_PROTOCOL=http
NODE_ENV=production
GENERIC_TIMEZONE=Asia/Tokyo
N8N_BASIC_AUTH_ACTIVE=true
N8N_SECURE_COOKIE=false

# AWS設定
AWS_DEFAULT_REGION=us-east-1  # Bedrock用
```

## EC2インスタンス設定

### 自動セットアップ

EC2インスタンスは起動時に以下が自動実行されます：

```bash
# Dockerインストール
yum update -y
yum install -y docker
systemctl start docker
systemctl enable docker

# Docker Composeインストール
curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
chmod +x /usr/local/bin/docker-compose

# n8nデータディレクトリ作成
mkdir -p /home/ec2-user/n8n-data

# Docker Compose設定ファイル作成とn8n起動
```

### カスタマイズ

EC2にログインして設定を変更可能：

```bash
# SSHログイン
ssh -i your-key.pem ec2-user@<EC2_PUBLIC_IP>

# Docker Compose設定編集
vim /home/ec2-user/docker-compose.yml

# n8n再起動
cd /home/ec2-user
docker-compose restart
```

## デプロイ手順

```bash
# 1. 依存関係インストール
npm install

# 2. ビルドとテスト
npm run build
npm test

# 3. CDK Bootstrap（初回のみ）
npx cdk bootstrap

# 4. デプロイ
npx cdk deploy

# 5. 出力値を確認
# - InstancePublicIP: n8nアクセスURL (http://IP)
# - N8nAdminCredentials: 管理者認証情報ARN
# - SSHCommand: SSH接続コマンド
```

## 認証情報の取得

```bash
# n8n管理者認証情報を取得
aws secretsmanager get-secret-value --secret-id <N8nAdminCredentials_ARN> --query SecretString --output text | jq .
```

## アクセス方法

1. EC2のPublic IPでn8nにアクセス（http://IP）
2. Basic認証でログイン（admin / 自動生成パスワード）
3. 初回セットアップを完了

## バックアップ

```bash
# EBSスナップショット作成
aws ec2 create-snapshot --volume-id <VOLUME_ID> --description "n8n-backup-$(date +%Y%m%d)"

# データフォルダのバックアップ
scp -i your-key.pem -r ec2-user@<EC2_IP>:/home/ec2-user/n8n-data ./backup/
```
# n8n Self-hosted Environment

n8nをAWS上でセルフホストするためのプロジェクトです。

## 🚀 クイックスタート

### ローカル環境（5分）
```bash
npm run setup
npm start
# → http://localhost:5678
```

### AWS環境（10分）
```bash
# 1. AWS認証設定
aws configure

# 2. Bedrockモデルアクセス許可（us-east-1）

# 3. デプロイ
cd cdk
npm install && npm test
./SAFE-BOOTSTRAP.sh && npx cdk deploy
```

## 📚 ドキュメント

### 利用者向け
- [クイックスタートガイド](docs/user/QUICK-START.md) - 5分でローカル、10分でAWS
- [AWS認証設定](docs/user/AWS-SETUP.md) - AWS CLI設定方法

### 開発者向け
- [テスト・開発ガイド](docs/developer/TESTING-GUIDE.md) - テスト実行とデバッグ
- [IAMユーザー作成](docs/developer/CREATE-CDK-USER.md) - CDKデプロイ用権限設定

### デプロイメント
- [デプロイメントガイド](docs/deployment/DEPLOYMENT.md) - 本番デプロイ手順
- [メール受信セットアップ](docs/deployment/EMAIL-SETUP.md) - SES + S3メール受信設定
- [トラブルシューティング](docs/deployment/BOOTSTRAP-FIX.md) - Bootstrap問題解決

### アーキテクチャ
- [システム構成](docs/architecture/AWS-ARCHITECTURE.md) - 全体アーキテクチャ
- [メール受信アーキテクチャ](docs/architecture/EMAIL-ARCHITECTURE.md) - SES + S3詳細設計
- [構成図](docs/architecture/aws-architecture.drawio) - Draw.io形式

## 🏗️ アーキテクチャ概要

```
User → EC2 (Docker + n8n) → SQLite Database
         ↓
    Bedrock AI (us-east-1)

Email System:
Internet → Route 53 → SES → S3 → n8n S3 Trigger
```

- **コスト**: 月額 $10-15（個人利用想定）+ メール $1-3
- **リージョン**: 東京（ap-northeast-1）統一
- **AI**: Bedrock（us-east-1）クロスリージョンアクセス
- **メール**: SES + S3 + n8n S3 Trigger統合

## 🛠️ 技術スタック

- **インフラ**: AWS CDK (TypeScript)
- **コンピュート**: EC2 t3.micro
- **データベース**: SQLite
- **コンテナ**: Docker + Docker Compose
- **AI**: Amazon Bedrock
- **メール**: SES + S3 + EventBridge
- **ローカル**: Docker Compose

## 📋 前提条件

- AWS アカウント
- Docker Desktop
- Node.js 18+
- AWS CLI v2

## 🔧 開発

```bash
# ローカル開発
npm run setup
npm start

# CDK開発
cd cdk
npm install
npm run build
npm test
```

## 📞 サポート

問題が発生した場合は、該当するドキュメントを参照してください：

- **ローカル環境**: [テスト・開発ガイド](docs/developer/TESTING-GUIDE.md)
- **AWS設定**: [AWS認証設定](docs/user/AWS-SETUP.md)
- **デプロイ問題**: [トラブルシューティング](docs/deployment/BOOTSTRAP-FIX.md)
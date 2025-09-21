# クイックスタートガイド

## 🚀 5分でローカル実行

```bash
# 1. リポジトリクローン（または既存ディレクトリで）
cd n8n-selfhost

# 2. ローカル環境起動
npm run setup
npm start

# 3. ブラウザでアクセス
open http://localhost:5678
```

## ☁️ AWSデプロイ（10分）

### 前提条件
- AWSアカウント
- AWS CLI設定済み
- Node.js 18+

### 手順
```bash
# 1. IAMユーザー作成（マネジメントコンソール）
# CREATE-CDK-USER.md の手順1-4を実行

# 2. 認証情報設定
aws configure
# Access Key ID: <作成したキー>
# Secret Access Key: <作成したシークレット>
# Region: ap-northeast-1

# 3. Bedrockモデルアクセス許可（マネジメントコンソール）
# us-east-1リージョンでClaude 3.5 Sonnetを有効化

# 4. CDKデプロイ
cd cdk
npm install
npm test
./SAFE-BOOTSTRAP.sh
npx cdk deploy

# 5. 出力されたPublic IPでアクセス (http://IP)
```

## 📋 チェックリスト

### ローカル環境
- [ ] Docker Desktop起動中
- [ ] `npm start` でエラーなし
- [ ] http://localhost:5678 でn8nアクセス可能

### AWS環境
- [ ] IAMユーザー作成済み
- [ ] AWS CLI認証設定済み
- [ ] Bedrockモデルアクセス許可済み
- [ ] CDKデプロイ成功
- [ ] n8nにブラウザアクセス可能

## 🔧 トラブルシューティング

### ローカル環境
```bash
# Dockerエラー
docker system prune -f
npm stop && npm start

# ポート競合
lsof -ti:5678 | xargs kill -9
```

### AWS環境
```bash
# 認証エラー
aws sts get-caller-identity

# Bootstrap未実行
./SAFE-BOOTSTRAP.sh

# 権限不足
# CREATE-CDK-USER.mdのポリシーを確認
```

## 📞 サポート

- **ローカル環境**: `TESTING-GUIDE.md`参照
- **AWS設定**: `CREATE-CDK-USER.md`参照
- **アーキテクチャ**: `docs/AWS-ARCHITECTURE.md`参照
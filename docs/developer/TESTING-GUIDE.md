# テスト・ローカル実行ガイド

## 1. ローカル環境でのn8n実行

### Docker Composeでテスト
```bash
# プロジェクトルートで実行
npm run setup    # YAML lint + 依存関係インストール
npm start        # n8n + SQLite起動

# 別ターミナルでログ確認
npm run logs

# アクセス確認
open http://localhost:5678

# 停止
npm stop
```

### 初回セットアップ確認
1. http://localhost:5678 にアクセス
2. 管理者アカウント作成
3. ワークフロー作成テスト
4. SQLiteデータ永続化確認（再起動後もデータが残る）

## 2. CDKテスト実行

### 前提条件確認
```bash
# Node.js バージョン確認（18以上推奨）
node --version

# AWS CLI確認
aws --version

# 認証情報確認
aws sts get-caller-identity
```

### CDKプロジェクトテスト
```bash
cd cdk

# 依存関係インストール
npm install

# TypeScript コンパイル
npm run build

# Lint チェック
npm run lint

# フォーマット確認
npm run format:check

# 単体テスト実行
npm test

# テスト詳細出力
npm test -- --verbose

# カバレッジ確認
npm test -- --coverage
```

### CDK構文チェック
```bash
# CloudFormationテンプレート生成
npx cdk synth

# 差分確認（初回は全て新規）
npx cdk diff

# セキュリティチェック
npm audit
```

## 3. 段階的デプロイテスト

### Bootstrap確認
```bash
# Bootstrap状態確認
aws cloudformation describe-stacks --stack-name CDKToolkit --region ap-northeast-1

# Bootstrap実行（未実行の場合）
npx cdk bootstrap
```

### Dry Run（実際のデプロイなし）
```bash
# 生成されるリソース確認
npx cdk synth > template.yaml
cat template.yaml | grep "Type:"

# 推定コスト確認（AWS Pricing Calculator使用）
# VPC: 無料
# EC2 t3.micro: $8.50/月
# EBS 8GB gp3: $0.80/月
# データ転送: $0.50/月
# 合計: 約$10/月
```

### 実際のデプロイ
```bash
# デプロイ実行
npx cdk deploy

# 確認プロンプトで 'y' を入力
# 約5-10分でデプロイ完了

# 出力値確認
aws cloudformation describe-stacks --stack-name N8nStack --query 'Stacks[0].Outputs'
```

## 4. デプロイ後の動作確認

### n8nアクセステスト
```bash
# EC2 Public IP取得
EC2_IP=$(aws cloudformation describe-stacks --stack-name N8nStack --query 'Stacks[0].Outputs[?OutputKey==`InstancePublicIP`].OutputValue' --output text)

# ヘルスチェック
curl -I http://$EC2_IP/

# ブラウザでアクセス
echo "n8n URL: http://$EC2_IP"
```

### 認証情報取得
```bash
# n8n管理者認証情報取得
SECRET_ARN=$(aws cloudformation describe-stacks --stack-name N8nStack --query 'Stacks[0].Outputs[?OutputKey==`N8nAdminCredentials`].OutputValue' --output text)

aws secretsmanager get-secret-value --secret-id $SECRET_ARN --query SecretString --output text | jq .
```

### Bedrockテスト
```bash
# Bedrockモデル一覧確認
aws bedrock list-foundation-models --region us-east-1

# n8nでBedrockノード作成テスト
# 1. n8nにログイン
# 2. 新しいワークフロー作成
# 3. AWS Bedrockノード追加
# 4. Claude 3.5 Sonnetでテスト実行
```

## 5. ログとモニタリング

### EC2ログ確認
```bash
# EC2にSSH接続
EC2_IP=$(aws cloudformation describe-stacks --stack-name N8nStack --query 'Stacks[0].Outputs[?OutputKey==`InstancePublicIP`].OutputValue' --output text)
ssh -i your-key.pem ec2-user@$EC2_IP

# Dockerログ確認
sudo docker logs n8n-selfhost_n8n_1 -f
```

### SQLiteデータベース確認
```bash
# SQLiteファイル確認
ls -la /home/ec2-user/n8n-data/database.sqlite

# データベースサイズ確認
du -h /home/ec2-user/n8n-data/
```

## 6. トラブルシューティング

### よくあるエラーと対処法

#### EC2インスタンス起動失敗
```bash
# EC2インスタンス状態確認
aws ec2 describe-instances --filters "Name=tag:aws:cloudformation:stack-name,Values=N8nStack"

# ユーザーデータログ確認
aws ec2 get-console-output --instance-id <INSTANCE_ID>
```

#### Docker起動エラー
```bash
# SSHでEC2に接続してDocker状態確認
sudo systemctl status docker
sudo docker ps -a
```

#### Bedrockアクセスエラー
```bash
# モデルアクセス許可確認
aws bedrock list-foundation-models --region us-east-1 | jq '.modelSummaries[] | select(.modelId | contains("claude"))'
```

## 7. クリーンアップ

### リソース削除
```bash
# スタック削除
npx cdk destroy

# 確認プロンプトで 'y' を入力
# 約5-10分で削除完了

# Bootstrap削除（必要に応じて）
aws cloudformation delete-stack --stack-name CDKToolkit --region ap-northeast-1
```

### ローカル環境クリーンアップ
```bash
# Docker環境停止・削除
npm stop
docker system prune -f

# node_modules削除
rm -rf node_modules cdk/node_modules
```

## 8. 成功確認チェックリスト

- [ ] ローカルn8nが正常起動
- [ ] CDK単体テストが全てパス
- [ ] CDK synthが成功
- [ ] CDK deployが成功
- [ ] n8nにブラウザアクセス可能
- [ ] 管理者認証情報でログイン可能
- [ ] Bedrockノードが利用可能
- [ ] ワークフロー作成・実行が可能
- [ ] データが永続化される
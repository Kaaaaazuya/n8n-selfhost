# CDK Bootstrap エラー修正手順

## エラー内容
```
The repository with name 'cdk-hnb659fds-container-assets-704164288482-ap-northeast-1' does not exist in the registry
```

## 原因
CDK Bootstrapで作成されるECRリポジトリが削除されているか、不完全な状態

## 修正手順

### 1. 既存のBootstrapスタックを削除
```bash
# CDKToolkitスタックの状態確認
aws cloudformation describe-stacks --stack-name CDKToolkit --region ap-northeast-1

# スタックを削除
aws cloudformation delete-stack --stack-name CDKToolkit --region ap-northeast-1

# 削除完了まで待機（5-10分）
aws cloudformation wait stack-delete-complete --stack-name CDKToolkit --region ap-northeast-1
```

### 2. S3バケットの手動削除（必要に応じて）
```bash
# CDK用S3バケット一覧確認
aws s3 ls | grep cdk-hnb659fds

# バケット内容を削除
aws s3 rm s3://cdk-hnb659fds-assets-704164288482-ap-northeast-1 --recursive

# バケットを削除
aws s3 rb s3://cdk-hnb659fds-assets-704164288482-ap-northeast-1
```

### 3. ECRリポジトリの手動削除（必要に応じて）
```bash
# CDK用ECRリポジトリ確認
aws ecr describe-repositories --region ap-northeast-1 | grep cdk-hnb659fds

# リポジトリを削除
aws ecr delete-repository --repository-name cdk-hnb659fds-container-assets-704164288482-ap-northeast-1 --region ap-northeast-1 --force
```

### 4. 新しいBootstrap実行
```bash
# 完全に新しいBootstrap
npx cdk bootstrap aws://704164288482/ap-northeast-1

# または環境変数を使用
npx cdk bootstrap
```

### 5. Bootstrap成功確認
```bash
# スタック確認
aws cloudformation describe-stacks --stack-name CDKToolkit --region ap-northeast-1 --query 'Stacks[0].StackStatus'

# 期待される出力: "CREATE_COMPLETE"
```

## 代替方法（クリーンBootstrap）

### 1. 異なるQualifierを使用
```bash
# カスタムQualifierでBootstrap
npx cdk bootstrap --qualifier n8ncdk aws://704164288482/ap-northeast-1

# デプロイ時にQualifierを指定
npx cdk deploy --qualifier n8ncdk
```

### 2. 手動でECRリポジトリを作成
```bash
# CDK用ECRリポジトリを手動作成
aws ecr create-repository --repository-name cdk-hnb659fds-container-assets-704164288482-ap-northeast-1 --region ap-northeast-1

# その後Bootstrap実行
npx cdk bootstrap
```

## 確認コマンド

```bash
# Bootstrap状態確認
aws cloudformation describe-stacks --stack-name CDKToolkit --region ap-northeast-1

# ECRリポジトリ確認
aws ecr describe-repositories --region ap-northeast-1

# S3バケット確認
aws s3 ls | grep cdk-hnb659fds
```

## 成功後のデプロイ

```bash
cd cdk
npm run build
npm test
npx cdk deploy
```
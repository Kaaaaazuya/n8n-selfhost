#!/bin/bash

# 完全なCDK Bootstrap クリーンアップスクリプト

echo "🧹 CDK Bootstrap 完全クリーンアップを開始..."

# アカウントIDを取得
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
REGION="ap-northeast-1"
BUCKET_NAME="cdk-hnb659fds-assets-${ACCOUNT_ID}-${REGION}"
ECR_REPO="cdk-hnb659fds-container-assets-${ACCOUNT_ID}-${REGION}"

echo "📋 アカウントID: $ACCOUNT_ID"
echo "📋 リージョン: $REGION"

# 1. CDKToolkitスタックを削除
echo "🗑️  CDKToolkitスタックを削除中..."
aws cloudformation delete-stack --stack-name CDKToolkit --region $REGION 2>/dev/null || echo "スタックが存在しないか、既に削除済み"

# 2. S3バケットの内容を削除
echo "🗑️  S3バケットの内容を削除中..."
aws s3 rm s3://$BUCKET_NAME --recursive 2>/dev/null || echo "バケットが存在しないか、既に空"

# 3. S3バケットを削除
echo "🗑️  S3バケットを削除中..."
aws s3 rb s3://$BUCKET_NAME 2>/dev/null || echo "バケットが存在しないか、既に削除済み"

# 4. ECRリポジトリを削除
echo "🗑️  ECRリポジトリを削除中..."
aws ecr delete-repository --repository-name $ECR_REPO --region $REGION --force 2>/dev/null || echo "ECRリポジトリが存在しないか、既に削除済み"

# 5. スタック削除完了まで待機
echo "⏳ スタック削除完了まで待機中..."
aws cloudformation wait stack-delete-complete --stack-name CDKToolkit --region $REGION 2>/dev/null || echo "スタックが存在しないため、待機をスキップ"

# 6. 残存リソースの確認と削除
echo "🔍 残存リソースを確認中..."

# S3バケットの確認
if aws s3 ls s3://$BUCKET_NAME 2>/dev/null; then
    echo "⚠️  S3バケットがまだ存在します。手動削除が必要です。"
    echo "   aws s3 rb s3://$BUCKET_NAME --force"
else
    echo "✅ S3バケットは削除済み"
fi

# ECRリポジトリの確認
if aws ecr describe-repositories --repository-names $ECR_REPO --region $REGION 2>/dev/null; then
    echo "⚠️  ECRリポジトリがまだ存在します。手動削除が必要です。"
    echo "   aws ecr delete-repository --repository-name $ECR_REPO --region $REGION --force"
else
    echo "✅ ECRリポジトリは削除済み"
fi

echo "🎯 クリーンアップ完了！"
echo ""
echo "🚀 新しいBootstrapを実行します..."

# 7. 新しいBootstrap実行
npx cdk bootstrap aws://$ACCOUNT_ID/$REGION

if [ $? -eq 0 ]; then
    echo "🎉 Bootstrap成功！"
    echo ""
    echo "次のコマンドでデプロイを実行してください："
    echo "  npx cdk deploy"
else
    echo "❌ Bootstrap失敗。手動で残存リソースを削除してください。"
    echo ""
    echo "手動削除コマンド："
    echo "  aws s3 rb s3://$BUCKET_NAME --force"
    echo "  aws ecr delete-repository --repository-name $ECR_REPO --region $REGION --force"
    echo "  aws cloudformation delete-stack --stack-name CDKToolkit --region $REGION"
fi
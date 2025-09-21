#!/bin/bash

# 安全なCDK Bootstrap スクリプト（既存リソースをスキップ）

echo "🛡️  安全なCDK Bootstrapを実行します..."

# アカウントIDとリージョンを取得
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
REGION="ap-northeast-1"
BUCKET_NAME="cdk-hnb659fds-assets-${ACCOUNT_ID}-${REGION}"
ECR_REPO="cdk-hnb659fds-container-assets-${ACCOUNT_ID}-${REGION}"

echo "📋 アカウントID: $ACCOUNT_ID"
echo "📋 リージョン: $REGION"

# 1. CDK通知を無効化
echo "📢 CDK通知を無効化..."
npx cdk acknowledge 34892 2>/dev/null || echo "通知は既に無効化済み"

# 2. 既存リソースの確認
echo "🔍 既存リソースを確認中..."

# S3バケットの確認
if aws s3 ls s3://$BUCKET_NAME 2>/dev/null; then
    echo "✅ S3バケット $BUCKET_NAME は既に存在します（スキップ）"
    S3_EXISTS=true
else
    echo "📦 S3バケット $BUCKET_NAME は存在しません（新規作成予定）"
    S3_EXISTS=false
fi

# ECRリポジトリの確認
if aws ecr describe-repositories --repository-names $ECR_REPO --region $REGION 2>/dev/null; then
    echo "✅ ECRリポジトリ $ECR_REPO は既に存在します（スキップ）"
    ECR_EXISTS=true
else
    echo "📦 ECRリポジトリ $ECR_REPO は存在しません（新規作成予定）"
    ECR_EXISTS=false
fi

# CDKToolkitスタックの確認
STACK_STATUS=$(aws cloudformation describe-stacks --stack-name CDKToolkit --region $REGION --query 'Stacks[0].StackStatus' --output text 2>/dev/null || echo "NOT_EXISTS")
if [ "$STACK_STATUS" = "CREATE_COMPLETE" ] || [ "$STACK_STATUS" = "UPDATE_COMPLETE" ]; then
    echo "✅ CDKToolkitスタックは正常に存在します"
    STACK_EXISTS=true
elif [ "$STACK_STATUS" = "ROLLBACK_COMPLETE" ] || [ "$STACK_STATUS" = "CREATE_FAILED" ]; then
    echo "⚠️  CDKToolkitスタックが失敗状態です（$STACK_STATUS）"
    STACK_FAILED=true
    STACK_EXISTS=false
else
    echo "📦 CDKToolkitスタックは存在しません（新規作成予定）"
    STACK_EXISTS=false
    STACK_FAILED=false
fi

# 3. 既存リソースがある場合の対処
if [ "$S3_EXISTS" = true ] || [ "$ECR_EXISTS" = true ] || [ "$STACK_FAILED" = true ]; then
    echo ""
    if [ "$STACK_FAILED" = true ]; then
        echo "⚠️  失敗したCDKスタックが検出されました。"
    else
        echo "⚠️  既存のCDKリソースが検出されました。"
    fi
    echo "   以下の選択肢があります："
    echo ""
    echo "   1. 既存リソースを使用してBootstrap続行"
    echo "   2. 既存リソースを削除して新規作成"
    echo "   3. 処理を中止"
    echo ""
    read -p "選択してください (1/2/3): " choice
    
    case $choice in
        1)
            echo "🔄 既存リソースを使用してBootstrap続行..."
            ;;
        2)
            echo "🗑️  既存リソースを削除中..."
            if [ "$S3_EXISTS" = true ]; then
                aws s3 rm s3://$BUCKET_NAME --recursive 2>/dev/null || true
                aws s3 rb s3://$BUCKET_NAME 2>/dev/null || true
            fi
            if [ "$ECR_EXISTS" = true ]; then
                aws ecr delete-repository --repository-name $ECR_REPO --region $REGION --force 2>/dev/null || true
            fi
            if [ "$STACK_EXISTS" = true ] || [ "$STACK_FAILED" = true ]; then
                aws cloudformation delete-stack --stack-name CDKToolkit --region $REGION
                echo "⏳ スタック削除完了まで待機中..."
                aws cloudformation wait stack-delete-complete --stack-name CDKToolkit --region $REGION
            fi
            ;;
        3)
            echo "❌ 処理を中止しました"
            exit 0
            ;;
        *)
            echo "❌ 無効な選択です"
            exit 1
            ;;
    esac
fi

# 4. Bootstrap実行
echo ""
echo "🚀 CDK Bootstrapを実行中..."

# --force オプションで既存リソースを上書き
npx cdk bootstrap aws://$ACCOUNT_ID/$REGION --force

if [ $? -eq 0 ]; then
    echo ""
    echo "🎉 Bootstrap成功！"
    echo ""
    echo "✅ 確認結果:"
    
    # 結果確認
    if aws cloudformation describe-stacks --stack-name CDKToolkit --region $REGION --query 'Stacks[0].StackStatus' --output text 2>/dev/null; then
        echo "   - CDKToolkitスタック: 作成済み"
    fi
    
    if aws s3 ls s3://$BUCKET_NAME 2>/dev/null; then
        echo "   - S3バケット: 利用可能"
    fi
    
    if aws ecr describe-repositories --repository-names $ECR_REPO --region $REGION 2>/dev/null; then
        echo "   - ECRリポジトリ: 利用可能"
    fi
    
    echo ""
    echo "次のコマンドでデプロイを実行してください："
    echo "  npx cdk deploy"
else
    echo ""
    echo "❌ Bootstrap失敗"
    echo "手動でリソースを確認してください："
    echo "  aws s3 ls | grep cdk-hnb659fds"
    echo "  aws ecr describe-repositories --region $REGION | grep cdk-hnb659fds"
    echo "  aws cloudformation describe-stacks --stack-name CDKToolkit --region $REGION"
fi
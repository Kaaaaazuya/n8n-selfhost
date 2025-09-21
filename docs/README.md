# ドキュメント構成

## 📁 ディレクトリ構成

```
docs/
├── user/           # 利用者向け（エンドユーザー）
├── developer/      # 開発者向け（開発・テスト）
├── deployment/     # デプロイメント（運用・保守）
└── architecture/   # アーキテクチャ（設計・調査）
```

## 🎯 対象者別ガイド

### 👤 利用者（n8nを使いたい）
1. [クイックスタートガイド](user/QUICK-START.md) - 最初に読む
2. [AWS認証設定](user/AWS-SETUP.md) - AWS設定方法

### 👨‍💻 開発者（コードを変更したい）
1. [テスト・開発ガイド](developer/TESTING-GUIDE.md) - 開発環境構築
2. [IAMユーザー作成](developer/CREATE-CDK-USER.md) - 権限設定

### 🚀 運用者（本番環境を管理したい）
1. [デプロイメントガイド](deployment/DEPLOYMENT.md) - 本番デプロイ
2. [トラブルシューティング](deployment/BOOTSTRAP-FIX.md) - 問題解決

### 🏗️ アーキテクト（設計を理解したい）
1. [システム構成](architecture/AWS-ARCHITECTURE.md) - 全体設計
2. [構成図](architecture/aws-architecture.drawio) - 視覚的構成

## 📋 フェーズ別ドキュメント

### Phase 1: 検証・学習
- [クイックスタートガイド](user/QUICK-START.md)
- [テスト・開発ガイド](developer/TESTING-GUIDE.md)

### Phase 2: 開発・カスタマイズ
- [システム構成](architecture/AWS-ARCHITECTURE.md)
- [IAMユーザー作成](developer/CREATE-CDK-USER.md)

### Phase 3: 本番運用
- [デプロイメントガイド](deployment/DEPLOYMENT.md)
- [トラブルシューティング](deployment/BOOTSTRAP-FIX.md)

## 🔍 目的別インデックス

### 初回セットアップ
1. [クイックスタートガイド](user/QUICK-START.md)
2. [AWS認証設定](user/AWS-SETUP.md)
3. [IAMユーザー作成](developer/CREATE-CDK-USER.md)

### 問題解決
1. [トラブルシューティング](deployment/BOOTSTRAP-FIX.md)
2. [テスト・開発ガイド](developer/TESTING-GUIDE.md)

### 理解・学習
1. [システム構成](architecture/AWS-ARCHITECTURE.md)
2. [構成図](architecture/aws-architecture.drawio)
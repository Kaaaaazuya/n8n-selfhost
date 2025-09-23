# AWS n8n セルフホスト アーキテクチャ

## 構成概要

```
User → Internet Gateway → EC2 (Docker + n8n) → SQLite Database
                              ↓
                        Secrets Manager
                              ↓
                      Amazon Bedrock (AI Agent)
```

## コンポーネント詳細

### ネットワーク層

#### VPC (Virtual Private Cloud)
- **役割**: 独立したプライベートネットワーク環境を提供
- **設定**: CIDR 10.0.0.0/16

#### Internet Gateway
- **役割**: VPCとインターネット間の通信を可能にする
- **用途**: ユーザーからのHTTPS/HTTPアクセスを受信

#### Public Subnet
- **役割**: インターネットからアクセス可能なリソース配置用
- **配置リソース**: Application Load Balancer
- **CIDR**: 10.0.1.0/24

#### Public Subnetのみ
- **役割**: EC2インスタンスを配置し、直接アクセスを可能にする
- **配置リソース**: EC2 t3.micro
- **CIDR**: 10.0.1.0/24
- **コスト最適化**: NAT Gateway不要、シングルAZ構成

### アプリケーション層

#### EC2 Instance (t3.micro)
- **役割**: n8nアプリケーションのホスト環境
- **特徴**:
  - コスト最適化されたインスタンスタイプ
  - Docker + Docker Composeでn8n実行
  - 直接HTTPアクセス可能
  - 自動起動設定
- **ポート**: 80 (HTTPアクセス)
- **コスト**: 約$8-10/月

### データ層

#### SQLite Database
- **役割**: n8nのワークフロー、実行履歴、設定データの永続化
- **特徴**:
  - ファイルベースの軽量データベース
  - サーバー不要、メンテナンスフリー
  - 個人利用に最適
  - EC2ローカルストレージに保存
- **ファイルパス**: /home/ec2-user/n8n-data/database.sqlite
- **コスト**: 無料（EC2ストレージに含まれる）

#### EBS永続ボリューム
- **役割**: n8nのデータ永続化（インスタンス停止時も保持）
- **特徴**:
  - 10GB gp3 EBSボリューム
  - インスタンス停止/開始でデータ保持
  - deleteOnTermination: false設定
- **用途**:
  - SQLiteデータベース
  - ワークフローファイル
  - アップロードファイル
  - カスタムノード
- **マウントパス**: /data/n8n/
- **コスト**: 約$0.96/月（10GB gp3）

### セキュリティ・管理層

#### Secrets Manager
- **役割**: 認証情報の安全な管理
- **管理対象**:
  - n8n管理者認証情報（admin/自動生成パスワード）
  - n8n暗号化キー（64文字）
- **特徴**: EC2からIAMロール経由でアクセス

#### Amazon Bedrock
- **役割**: AI Agent機能の提供
- **機能**:
  - 大規模言語モデル（LLM）へのアクセス
  - Claude、Llama等のFoundation Modelsを利用
  - n8nワークフローからのAI処理実行
- **用途**:
  - テキスト生成・要約
  - 自然言語処理
  - チャットボット機能

#### Security Groups
- **EC2 Security Group**: インターネットからの80ポート（HTTP）および22ポート（SSH）アクセス許可

#### IAM Roles
- **EC2 Instance Role**: Secrets Manager、Bedrockアクセス権限
- **Instance Profile**: EC2インスタンスにIAMロールをアタッチ

## データフロー

1. **ユーザーアクセス**: Internet Gateway経由でEC2にHTTPリクエスト
2. **アプリケーション処理**: Docker上のn8nがワークフロー実行
3. **AI処理**: 必要に応じてBedrockのAI Agentを呼び出し
4. **データ永続化**: SQLiteにメタデータ、ローカルストレージにファイル保存
5. **認証情報取得**: Secrets Managerから安全にn8n認証情報取得

## コスト最適化・シンプル構成

- **Single Instance**: 個人利用向けシングルEC2インスタンス構成
- **Cost Optimization**: 月額$11-16で運用可能（EBS追加で約$1増）
- **Data Persistence**: インスタンス停止時もデータ保持
- **Simplicity**: サーバーレスサービス不使用、メンテナンスフリー
- **Backup**: EBSスナップショットでデータバックアップ可能
- **Scalability**: 必要に応じてインスタンスタイプ変更可能

## インスタンス停止時のデータ保護

- **EBSボリューム**: インスタンス削除時も自動保持
- **自動マウント**: 起動時に/data/n8nに自動マウント
- **データ移行**: 既存データは初回起動時に自動移行
- **コスト効率**: 使用しない時はインスタンス停止でコスト削減
# AWS n8n セルフホスト アーキテクチャ

## 構成概要

```
User → Internet Gateway → ALB → ECS Fargate (n8n) → Aurora Serverless v2 PostgreSQL
                                      ↓
                                    EFS (data)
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

#### Private Subnet (2つ)
- **役割**: インターネットから直接アクセスできない安全な環境
- **配置リソース**: ECS Fargate、Aurora Serverless v2
- **CIDR**: 10.0.2.0/24, 10.0.3.0/24
- **冗長性**: Multi-AZ構成でAurora高可用性を実現

### アプリケーション層

#### Application Load Balancer (ALB)
- **役割**: HTTPS/HTTP終端とトラフィック分散
- **機能**:
  - SSL/TLS証明書による暗号化
  - ヘルスチェック機能
  - ECSタスクへのトラフィック転送
- **ポート**: 80 (HTTP), 443 (HTTPS)

#### ECS Fargate
- **役割**: n8nアプリケーションのコンテナ実行環境
- **特徴**:
  - サーバーレスコンテナ実行
  - 自動スケーリング対応
  - n8nio/n8nイメージを使用
- **ポート**: 5678 (n8nデフォルト)

### データ層

#### Aurora Serverless v2 PostgreSQL
- **役割**: n8nのワークフロー、実行履歴、設定データの永続化
- **設定**:
  - PostgreSQL 15互換
  - 自動スケーリング（0.5-128 ACU）
  - 使用量ベース課金
  - Multi-AZ配置（高可用性）
  - 自動バックアップ・ポイントインタイム復旧
- **ポート**: 5432
- **コスト**: 最小0.5 ACU（約$43/月）から負荷に応じて自動調整

#### EFS (Elastic File System)
- **役割**: n8nのファイルデータ永続化
- **用途**:
  - ワークフローファイル
  - アップロードファイル
  - カスタムノード
- **特徴**: 複数のECSタスクから同時アクセス可能

### セキュリティ・管理層

#### Secrets Manager
- **役割**: データベース認証情報の安全な管理
- **管理対象**:
  - Aurora PostgreSQLのユーザー名・パスワード
  - n8nの管理者認証情報
- **特徴**: 自動ローテーション対応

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
- **ALB Security Group**: インターネットからの80/443ポートアクセス許可
- **ECS Security Group**: ALBからの5678ポートアクセス許可
- **Aurora Security Group**: ECSからの5432ポートアクセス許可

#### IAM Roles
- **ECS Task Role**: Secrets Manager、EFS、Bedrockアクセス権限
- **ECS Execution Role**: ECRイメージプル、CloudWatchログ出力権限

## データフロー

1. **ユーザーアクセス**: Internet Gateway経由でALBにHTTPS/HTTPリクエスト
2. **負荷分散**: ALBがECS Fargateタスクにトラフィック転送
3. **アプリケーション処理**: n8nがワークフロー実行
4. **AI処理**: 必要に応じてBedrockのAI Agentを呼び出し
5. **データ永続化**: Aurora PostgreSQLにメタデータ、EFSにファイル保存
6. **認証情報取得**: Secrets Managerから安全にDB認証情報取得

## 高可用性・スケーラビリティ

- **Multi-AZ**: Aurora、EFSで複数AZ配置
- **Auto Scaling**: ECS Fargateタスク、Aurora ACUの自動スケーリング
- **Load Balancing**: ALBによる複数タスクへの負荷分散
- **Backup**: Auroraの自動バックアップとポイントインタイム復旧
- **Cost Optimization**: 負荷に応じたAurora ACU自動調整
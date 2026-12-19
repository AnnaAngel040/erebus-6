import { PolicyStatement } from "aws-cdk-lib/aws-iam";
import { App, Stack, Duration, CfnOutput, RemovalPolicy } from "aws-cdk-lib";
import { Table, AttributeType, BillingMode } from "aws-cdk-lib/aws-dynamodb";
import { WebSocketApi, WebSocketStage } from "aws-cdk-lib/aws-apigatewayv2";
import { WebSocketLambdaIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import { Function as Lambda, Runtime, Code } from "aws-cdk-lib/aws-lambda";
import { Bucket, BlockPublicAccess } from "aws-cdk-lib/aws-s3";
import { Distribution, ViewerProtocolPolicy } from "aws-cdk-lib/aws-cloudfront";
import { S3BucketOrigin } from "aws-cdk-lib/aws-cloudfront-origins";
import { BucketDeployment, Source } from "aws-cdk-lib/aws-s3-deployment";
import { buildSync } from "esbuild";
import { readFileSync } from "node:fs";
const app = new App(),
  stack = new Stack(app, "ErebusWatch");
const table = new Table(stack, "Sessions", {
  partitionKey: { name: "pk", type: AttributeType.STRING },
  billingMode: BillingMode.PAY_PER_REQUEST,
  timeToLiveAttribute: "expires",
  removalPolicy: RemovalPolicy.DESTROY,
});
buildSync({
  entryPoints: ["apps/server/aws.ts"],
  bundle: true,
  platform: "node",
  target: "node22",
  outfile: "build/lambda/index.js",
  minify: true,
});
const modelId = process.env.BEDROCK_MODEL_ID || "amazon.nova-micro-v1:0";
const authority = new Lambda(stack, "Authority", {
  runtime: Runtime.NODEJS_22_X,
  handler: "index.handler",
  code: Code.fromAsset("build/lambda"),
  environment: { TABLE: table.tableName, BEDROCK_MODEL_ID: modelId },
  memorySize: 512,
  timeout: Duration.seconds(12),
});
authority.addToRolePolicy(
  new PolicyStatement({
    actions: ["bedrock:InvokeModel"],
    resources: [
      stack.formatArn({
        service: "bedrock",
        account: "",
        resource: "foundation-model",
        resourceName: modelId,
      }),
    ],
  }),
);
table.grantReadWriteData(authority);
const api = new WebSocketApi(stack, "Crew", {
  defaultRouteOptions: {
    integration: new WebSocketLambdaIntegration("Actions", authority),
  },
  disconnectRouteOptions: {
    integration: new WebSocketLambdaIntegration("Disconnect", authority),
  },
});
const stage = new WebSocketStage(stack, "Live", {
  webSocketApi: api,
  stageName: "live",
  autoDeploy: true,
  throttle: { rateLimit: 40, burstLimit: 80 },
});
api.grantManageConnections(authority);
const bucket = new Bucket(stack, "Vessel", {
  blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
  removalPolicy: RemovalPolicy.DESTROY,
  autoDeleteObjects: true,
});
const distribution = new Distribution(stack, "Delivery", {
  defaultRootObject: "index.html",
  defaultBehavior: {
    origin: S3BucketOrigin.withOriginAccessControl(bucket),
    viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
  },
});
const html = readFileSync("dist/index.html", "utf8").replace(
  "<head>",
  '<head><script>window.erebusWire="' + stage.url + '"</script>',
);
new BucketDeployment(stack, "Publish", {
  destinationBucket: bucket,
  sources: [
    Source.asset("dist", { exclude: ["index.html"] }),
    Source.data("index.html", html),
  ],
  distribution,
  distributionPaths: ["/*"],
});
new CfnOutput(stack, "Play", {
  value: "https://" + distribution.distributionDomainName,
});
new CfnOutput(stack, "Wire", { value: stage.url });

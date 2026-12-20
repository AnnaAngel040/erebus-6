import { transmission } from "./mimic";
import type { APIGatewayProxyWebsocketEventV2 as Event } from "aws-lambda";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import {
  ApiGatewayManagementApiClient,
  PostToConnectionCommand,
} from "@aws-sdk/client-apigatewaymanagementapi";
import { request } from "../../packages/game";
import { apply, code, room, voicePeer, type Room } from "./rooms";
const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TableName = process.env.TABLE!;
async function read(pk: string) {
  return (
    await db.send(
      new GetCommand({ TableName, Key: { pk }, ConsistentRead: true }),
    )
  ).Item;
}
export async function handler(event: Event) {
  const {
    connectionId: id,
    domainName,
    stage,
    eventType,
  } = event.requestContext;
  const ok = { statusCode: 200, body: "" };
  if (eventType === "CONNECT") return ok;
  const api = new ApiGatewayManagementApiClient({
    endpoint: "https://" + domainName + "/" + stage,
  });
  async function post(ConnectionId: string, data: unknown) {
    try {
      await api.send(
        new PostToConnectionCommand({
          ConnectionId,
          Data: Buffer.from(JSON.stringify(data)),
        }),
      );
    } catch (e) {
      if ((e as Error).name !== "GoneException")
        console.error("Post failed", (e as Error).name);
    }
  }
  const fail = async (error: string) => {
    if (eventType !== "DISCONNECT") await post(id, { error });
    return ok;
  };
  if ((event.body?.length || 0) > 6000) return fail("Message too long");
  const parsed = request.safeParse(
    eventType === "DISCONNECT"
      ? { op: "leave" }
      : JSON.parse(event.body || "{}"),
  );
  if (!parsed.success) return fail("Invalid action");
  const a = parsed.data;
  const pk = "conn#" + id;
  const hello = ["host", "join", "resume"].includes(a.op);
  const key = hello
    ? a.op === "host"
      ? code()
      : a.code
    : (await read(pk))?.room;
  if (!key) return fail("Room not found");
  let cached: Promise<string> | undefined;
  let signature = "";
  const deadline = Date.now() + 1050;
  const host = a.op === "host";
  for (let i = 0; i < 5; i++) {
    const t = Date.now();
    const r: Room = host ? room(key) : (await read("room#" + key))?.value;
    if (!r || r.expires * 1000 < t) return fail("Room not found or expired");
    if (a.op === "voice") {
      const peer = voicePeer(r, id);
      if (peer && a.audio) await post(peer, { voice: a.audio });
      return ok;
    }
    const duplicate =
      a.actionId &&
      (["A", "B"] as const).some(
        (d) =>
          r.peers[d] === id && r.receipts[d].some((x) => x.id === a.actionId),
      );
    const rev = r.game.rev;
    let deck;
    try {
      deck = apply(r, id, a, t);
    } catch (e) {
      return fail((e as Error).message);
    }
    const g = r.game,
      last = g.chat.at(-1);
    const quick = a.op === "radio" && g.radio === t,
      discovery =
        g.solo &&
        g.comms &&
        a.op === "inspect" &&
        a.value !== undefined &&
        a.value < 8 &&
        g.records[a.value] === t &&
        (!g.leg || g.balance === 2),
      typed = a.op === "say" && last?.time === t;
    if (
      !duplicate &&
      deck === "A" &&
      (quick ||
        discovery ||
        (typed && (g.solo || (g.leg === 1 && g.balance === 1))))
    ) {
      const sig = [g.start, g.leg, g.balance, g.calls].join("-");
      if (!cached) {
        signature = sig;
        cached = transmission(
          g,
          a,
          undefined,
          Math.max(1, deadline - Date.now()),
        );
      }
      const line = sig === signature ? await cached : "";
      if (line) {
        if (quick) {
          g.callText = line;
          if (g.contradiction === t) g.firstCall = line;
        } else if (g.solo && (!g.leg || g.balance === 2))
          g.chat = [
            ...g.chat.slice(-4),
            { deck: "B", text: line, time: t + 1 },
          ];
        else if (last) last.heard = line;
      }
    }
    const changed = r.game.rev !== rev;
    if (changed) {
      const writes: NonNullable<
        ConstructorParameters<typeof TransactWriteCommand>[0]["TransactItems"]
      > = [
        {
          Put: {
            TableName,
            Item: {
              pk: "room#" + key,
              value: r,
              rev: r.game.rev,
              expires: r.expires,
            },
            ConditionExpression: host ? "attribute_not_exists(pk)" : "rev = :v",
            ...(!host ? { ExpressionAttributeValues: { ":v": rev } } : {}),
          },
        },
      ];
      if (hello)
        writes.push({
          Put: {
            TableName,
            Item: { pk, room: key, expires: r.expires },
            ConditionExpression: "attribute_not_exists(pk)",
          },
        });
      if (a.op === "leave") writes.push({ Delete: { TableName, Key: { pk } } });
      try {
        await db.send(new TransactWriteCommand({ TransactItems: writes }));
      } catch (e) {
        if ((e as Error).name === "TransactionCanceledException" && !host) {
          await new Promise((resolve) =>
            setTimeout(resolve, 15 + Math.random() * 55),
          );
          continue;
        }
        throw e;
      }
    }
    await Promise.all(
      (["A", "B"] as const).map((d) => {
        const to = r.peers[d];
        if (to && (changed || d === deck))
          return post(to, {
            game: r.game,
            deck: d,
            now: t,
            ack:
              d === deck && a.actionId
                ? r.receipts[deck].find((x) => x.id === a.actionId)
                : undefined,
          });
      }),
    );
    return ok;
  }
  return ok;
}

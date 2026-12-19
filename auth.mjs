import { timingSafeEqual } from "node:crypto";
import { CognitoJwtVerifier } from "aws-jwt-verify";
import { cloud, problem } from "./db.mjs";

export const internalCoordinator = Object.freeze({
  role: "coordinator",
  sub: "system",
  alias: "Coordinator",
  shelterIds: [],
});
let verifier;
export function actorFromClaims(claims) {
  const groups = claims["cognito:groups"] || [];
  const shelterIds = groups
    .filter((g) => g.startsWith("Shelter_"))
    .map((g) => g.slice(8));
  return {
    sub: claims.sub,
    role: groups.includes("Coordinators")
      ? "coordinator"
      : shelterIds.length
        ? "shelter"
        : "volunteer",
    alias: "Member",
    shelterIds,
  };
}
export function requireRole(actor, ...roles) {
  if (!actor || !roles.includes(actor.role))
    throw problem("Your role cannot perform this operation.", 403);
}
export async function authenticate(headers) {
  const supplied = headers.authorization?.replace(/^Bearer /, "") || "";
  const expected = process.env.DISPATCH_TOKEN;
  if (
    expected?.length >= 32 &&
    Buffer.byteLength(supplied) === Buffer.byteLength(expected) &&
    timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))
  ) {
    return {
      ...internalCoordinator,
      sub: "coordinator-key",
      alias: "Coordinator key",
    };
  }
  if (!supplied && !cloud)
    return {
      ...internalCoordinator,
      sub: "local-coordinator",
      alias: "Local coordinator",
    };
  if (!supplied)
    throw problem(
      "Sign in or unlock coordinator access before changing data.",
      401,
    );
  if (!process.env.COGNITO_USER_POOL_ID || !process.env.COGNITO_CLIENT_ID)
    throw problem("The access credential is invalid.", 401);
  try {
    verifier ||= CognitoJwtVerifier.create({
      userPoolId: process.env.COGNITO_USER_POOL_ID,
      tokenUse: "access",
      clientId: process.env.COGNITO_CLIENT_ID,
    });
    return actorFromClaims(await verifier.verify(supplied));
  } catch {
    throw problem(
      "Your sign-in expired or the token is invalid. Sign in again.",
      401,
    );
  }
}
export function authConfig() {
  return {
    enabled: Boolean(
      process.env.COGNITO_USER_POOL_ID && process.env.COGNITO_CLIENT_ID,
    ),
    region: process.env.AWS_REGION || "ap-south-1",
    userPoolId: process.env.COGNITO_USER_POOL_ID || null,
    clientId: process.env.COGNITO_CLIENT_ID || null,
  };
}

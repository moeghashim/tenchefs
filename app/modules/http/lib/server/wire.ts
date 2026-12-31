import { Array as Arr, Predicate, Record as Rec, Schema } from "effect";
import type { ErrorResponse, HealthResponse, SchemaProblems } from "../../index.ts";
import { HttpServerResponse } from "effect/http";
import { IsoTimeSchema } from "../../../time/server.ts";
import { matchesWire } from "../../index.ts";

const SHORTEST_CODE = 1;
const ErrorCodeSchema = Schema.String.check(Schema.isMinLength(SHORTEST_CODE));
const ErrorBodySchema = Schema.Struct({
  code: ErrorCodeSchema,
  details: Schema.optionalKey(Schema.Unknown),
  message: Schema.String,
});

const PathPartSchema = Schema.Union([Schema.String, Schema.Finite]);
const SchemaProblemSchema = Schema.Struct({ message: Schema.String, path: Schema.Array(PathPartSchema) });

const ownDirectives = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' data: blob:",
  "media-src 'self'",
  "connect-src 'self' https://api.github.com",
  "base-uri 'none'",
  "form-action 'none'",
];

function policyFramedBy(ancestors: readonly string[]): string {
  const framing = Arr.match(ancestors, {
    onEmpty: () => "'none'",
    onNonEmpty: (origins) => Arr.join(origins, " "),
  });
  return Arr.join([...ownDirectives, `frame-ancestors ${framing}`], "; ");
}

const contentSecurityPolicy = policyFramedBy([]);

const unframedHeaders = { "referrer-policy": "no-referrer", "x-content-type-options": "nosniff" };

function securityHeadersFor(ancestors: readonly string[]): Readonly<Record<string, string>> {
  const policy = { "content-security-policy": policyFramedBy(ancestors), ...unframedHeaders };
  return Arr.match(ancestors, {
    onEmpty: () => ({ ...policy, "x-frame-options": "DENY" }),
    onNonEmpty: () => policy,
  });
}

const YEAR_SECONDS = 31_536_000;

const strictTransportSecurity = { "strict-transport-security": `max-age=${String(YEAR_SECONDS)}` };

function withSecurityHeaders(ancestors: readonly string[]) {
  const securityHeaders = securityHeadersFor(ancestors);
  return (response: HttpServerResponse.HttpServerResponse, secure: boolean): HttpServerResponse.HttpServerResponse => {
    let wanted = securityHeaders;
    if (secure) {
      wanted = { ...securityHeaders, ...strictTransportSecurity };
    }
    const missing = Rec.filter(wanted, (_value, name) => !Predicate.hasProperty(response.headers, name));
    return HttpServerResponse.setHeaders(response, missing);
  };
}

interface ProxyReport {
  readonly address: string;
  readonly protocol: "http" | "https";
}

function protocolOf(scheme: string): ProxyReport["protocol"] {
  if (scheme === "https") {
    return "https";
  }
  return "http";
}

function flyReportOf({
  "fly-client-ip": address = "",
  "x-forwarded-proto": scheme = "",
}: Readonly<Record<string, string | undefined>>): ProxyReport {
  return { address, protocol: protocolOf(scheme) };
}

export const HealthResponseSchema = matchesWire<HealthResponse>()(
  Schema.Struct({ status: Schema.Literal("ok"), time: IsoTimeSchema, version: Schema.String }),
);

export const ErrorResponseSchema = matchesWire<ErrorResponse>()(Schema.Struct({ error: ErrorBodySchema }));

export const SchemaProblemsSchema = matchesWire<SchemaProblems>()(Schema.Array(SchemaProblemSchema));

export { contentSecurityPolicy, flyReportOf, withSecurityHeaders };

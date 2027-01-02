import type { LanguageResponse } from "../../index.ts";
import { Schema } from "effect";
import { isLanguageTag } from "../../index.ts";
import { matchesWire } from "../../../http/index.ts";

const LanguageTagSchema = Schema.String.pipe(Schema.refine(isLanguageTag, { identifier: "LanguageTag" }));

const LanguageFields = Schema.Struct({ language: Schema.NullOr(LanguageTagSchema) });

export const ChooseLanguageRequestSchema = LanguageFields;

export const LanguageResponseSchema = matchesWire<LanguageResponse>()(LanguageFields);

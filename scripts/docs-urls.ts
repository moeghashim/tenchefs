import { URL_LIST, listedUrls, urlPages, urlsIn, withNewUrls } from "./lib/docs-urls.ts";
import { readFileSync, writeFileSync } from "node:fs";

const listed = listedUrls(readFileSync(URL_LIST, "utf8"));
const current = urlsIn(urlPages());
writeFileSync(URL_LIST, withNewUrls({ current, listed }));

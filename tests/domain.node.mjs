import { test } from "node:test";
import assert from "node:assert/strict";
import * as api from "../lib/domain.ts";
import { domainCases } from "./domain-cases.mjs";
domainCases(test, assert, api);

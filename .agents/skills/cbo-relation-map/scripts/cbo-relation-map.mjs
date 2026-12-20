#!/usr/bin/env node
// cbo-relation-map v0.7.0：客户业务对象关系快照 → 中文只读关系图报告（内联 SVG）；不连接 SAP、不修改快照或对象。
import { runCboRelationMapCli } from '../../../sap/toolkit/lib/cbo-relation-map-cli.mjs';

runCboRelationMapCli(process.argv.slice(2));

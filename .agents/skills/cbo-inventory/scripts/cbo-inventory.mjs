#!/usr/bin/env node
// cbo-inventory v0.8.0：客户业务对象盘点快照 → 中文只读盘点报告；不连接 SAP、不修改快照或对象。
import { runCboInventoryCli } from '../../../sap/toolkit/lib/cbo-inventory-cli.mjs';

runCboInventoryCli(process.argv.slice(2));

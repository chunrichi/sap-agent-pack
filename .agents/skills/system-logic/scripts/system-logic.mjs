#!/usr/bin/env node
// system-logic v0.8.0：全系统证据图 → 跨包/入口/数据/循环/分层反演与离线报告；只读本地快照，不连接 SAP。
import { runSystemLogicCli } from '../../../sap/toolkit/lib/system-logic-cli.mjs';
runSystemLogicCli(process.argv.slice(2));

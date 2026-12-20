#!/usr/bin/env node
// abap-build v0.8.0：离线构建计划 → ABAP 源码草稿、diff 与写入门禁；不连接或写入 SAP。
import { runAbapBuildCli } from '../../../sap/toolkit/lib/abap-build-cli.mjs';
runAbapBuildCli(process.argv.slice(2));

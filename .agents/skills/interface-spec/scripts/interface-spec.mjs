#!/usr/bin/env node
// interface-spec v0.6.0：接口定义快照 → 中文接口映射规格说明书；不连接 SAP、不执行转换、不修改快照。
import { runInterfaceSpecCli } from '../../../sap/toolkit/lib/interface-spec-cli.mjs';

runInterfaceSpecCli(process.argv.slice(2));

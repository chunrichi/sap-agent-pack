#!/usr/bin/env node
// sap-consult v0.8.0：模块知识只读检索 → 带引用的咨询简报；不连接 SAP、不修改知识包。
import { runConsultCli } from '../../../sap/toolkit/lib/consult-cli.mjs';

runConsultCli(process.argv.slice(2));

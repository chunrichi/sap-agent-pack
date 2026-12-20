#!/usr/bin/env node
// adobe-build v0.6.0（实验/未来项）：离线 Adobe 表单构建可行性草案；不生成可部署表单、不连接 SAP/ADS。
import { runFormBuildCli } from '../../../sap/toolkit/lib/form-build-cli.mjs';
runFormBuildCli(process.argv.slice(2), 'adobe-build');

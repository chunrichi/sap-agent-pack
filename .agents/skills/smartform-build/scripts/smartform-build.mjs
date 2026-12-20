#!/usr/bin/env node
// smartform-build v0.6.0：离线 SmartForm 构建规格/元数据包；不连接 SAP、不生成可导入 SmartForm 源码/XML、不创建/激活/打印表单。
import { runFormBuildCli } from '../../../sap/toolkit/lib/form-build-cli.mjs';
runFormBuildCli(process.argv.slice(2), 'smartform-build');

---
title: "基于机器视觉的垫圈外观在线检测系统"
date: 2026-12-31
draft: false
tags: ["机器视觉", "HALCON", "上位机", "C#"]
categories: ["项目实践"]
summary: "WinForms 上位机 + 海康相机 + 西门子 S7-1500 + HALCON 的垫圈外观在线检测系统"
---

## 项目概述

面向垫圈外观检测场景的在线检测系统：相机采集垫圈图像，上位机完成视觉处理与结果判定，并与 PLC 联动控制产线动作。具体检测指标以实际测试结果为准，后续会在博客更新实测记录。

## 技术栈

- C# / WinForms 上位机
- 海康工业相机图像采集
- HALCON 视觉处理（形状匹配定位、缺陷检测）
- 西门子 S7-1500 PLC 通信与设备联动

## 系统组成

- 上位机界面与检测流程控制
- 相机图像采集与参数配置
- HALCON 视觉处理与结果判定
- PLC 通信、检测结果展示与记录

## 源码

公开仓库：[github.com/lijianqiang666/WasherVisionInspection](https://github.com/lijianqiang666/WasherVisionInspection)

## 总结

这个项目让我把上位机开发、机器视觉和工业通信串成了一个完整闭环。后续计划在博客拆解其中的视觉算法、PLC 通信和界面设计细节。

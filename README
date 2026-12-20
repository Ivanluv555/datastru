# 期末复习快速规划

在「考试清单」录入学分和期末占比，在「准备规划」填写平时估分、卷面估分、总评及格线与知识点。总评按平时估分和期末成绩的比例加权，未舍入的总评达线即获得该科全部学分，不设额外卷面最低分。A 优先提高所选课程的加权平均分，B 优先获得更多学分。

平时估分默认 75 分，可修改；已有估分（包括 0 分）保留。点击「添加知识点」直接在表格内填写，回车保存，Esc 取消。原及格线数值保留，计算时按总评及格线解释，请核对。独立示例可运行 `python docs/12-算法原型/planner.py`，输入 1 后用 180 分钟比较两种目标。

## Docker Compose 运行

启动 Docker Desktop 并使用 Linux 容器。在项目根目录执行

    docker compose up -d --build --wait
    docker compose ps

健康检查通过后访问 http://127.0.0.1:8080/ 。首次构建需要联网下载镜像和 npm、Maven 依赖。宿主机无需安装 Node.js 或 Java。

如果 8080 已被占用，在 PowerShell 中先设置 `$env:REVIEW_PORT = '18080'` 再执行启动命令，改用 http://127.0.0.1:18080/ 。前端容器的端口始终为 8080，宿主机只发布前端端口并绑定到回环地址。

## 日常维护

    docker compose logs --tail 100 -f frontend planner
    docker compose stop
    docker compose start
    docker compose down

以上命令分别用于跟踪日志、停止、恢复和移除服务。修改源码后重新执行带 --build 的启动命令。检查接口可访问 http://127.0.0.1:8080/api/v1/exams ，空库应返回 []。

SQLite 文件位于容器内 /data/review.db，保存在 Compose 命名卷 review-data。普通 down 和重建容器都会保留该卷。不要使用 down -v，除非确定要删除数据。更改 Compose 项目名会切换到另一份卷。容器首次启动使用独立空库，不自动导入本地 JAR 创建的 review.db。

## 构建结构

Compose 运行两个服务，均以非 root 用户运行：

- `frontend` 使用 Node.js 24 测试和构建 React，由 Nginx 提供构建产物，并把 `/api/v1/` 请求转发给 `planner`。页面和 API 使用同一个浏览器地址。
- `planner` 使用 Maven 和 JDK 25 测试并打包 Java 21 目标，运行阶段使用 Temurin 25 JRE。它只在 Compose 网络内提供 API，健康检查通过查询考试清单验证数据库连接。

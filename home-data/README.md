# 家庭数据管理

家庭内部使用的数据管理页面，包含两个栏目：

- 家庭日常菜单：菜单、图片、说明、添加人、添加日期
- 娱乐项目：项目、图片、说明、添加人、添加日期

进入前必须登录。添加人取自当前登录用户，添加日期在创建时写入。数据保存在本目录的 `data/` 中，包括 SQLite 数据库和上传图片，重启后仍会保留。`data/` 不会进入 git。

页面、登录、静态资源和接口都挂在 `/home` 下，便于以后通过 `http://47.120.58.243/home` 访问。当前仓库只包含应用代码，尚未部署到服务器。

## 本地运行

需要 Python 3.10 或更高版本。

```bash
cd home-data
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export HOME_ADMIN_USER=family
export HOME_ADMIN_PASSWORD='请换成你自己的密码'
python server.py
```

浏览器打开 http://127.0.0.1:4790/home/

默认监听 `127.0.0.1:4790`。可用环境变量修改：

- `HOST`：监听地址，默认 `127.0.0.1`
- `PORT`：端口，默认 `4790`
- `HOME_DATA_DIR`：数据目录，默认是本应用下的 `data/`
- `HOME_COOKIE_SECURE=1`：在 HTTPS 反向代理后把登录 Cookie 标为 Secure

## 首次启动创建管理员

数据库里还没有任何用户时，进程会读取：

- `HOME_ADMIN_USER`
- `HOME_ADMIN_PASSWORD`

两者都设置后，才会创建第一个管理员，密码以 PBKDF2 哈希保存。不要把真实密码写进仓库、README 或提交记录。

如果首次启动时没有设置这两个变量，应用仍会启动，但登录会提示尚未创建管理员。设置变量后重新启动即可。管理员创建成功后，再次启动不会用环境变量覆盖已有账号。

## 以后放到服务器时

应用本身继续监听本机地址即可。反向代理把 `/home` 转到该进程，例如转到 `http://127.0.0.1:4790`。本说明不包含服务器登录或部署步骤。

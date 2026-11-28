# DUDU7 Photography

作品展示 + 价格计算 + WhatsApp 预约 + 管理后台（预约录入和经营分析）。Next.js 14 (App Router) + TypeScript + Tailwind + Supabase，部署到 Vercel。

金额一律 SGD，日期时间一律 Asia/Singapore。

## 网站结构

| 页面 | 内容 |
|---|---|
| `/` 主页 | 大图、三个分类、作品条、预约入口 |
| `/gallery` 作品 | 等高拼行排版，横图竖图混排，每行拼满；点开看大图；按分类筛选 |
| `/pricing` 价格 | 收费公式、基础收费、附加费用、拍摄设备、预约须知；下面是计算器（选项全部是按钮，道具是带图卡片） |
| `/booking` 预约 | 日历 + 三个时段。选好后点 Book，直接打开 WhatsApp，消息里写好日期和时间。客人至少提前一天预约 |
| `/admin` 后台 | 经营分析、预约、日历、作品、价格、道具、网站设置 |

预约流程：客人在网站选日期时间 → WhatsApp 和你确认并付定金 → 你在后台「New booking」录入，时段立即锁定（前台显示已约）→ 拍完后在这笔预约里填「实际收费」，订单完成。不记录付款方式和定金尾款明细。

预约只有三个状态：Confirmed（已录入、锁定时段）、Completed（已填实际收费）、Cancelled（取消后时段释放，记录保留）。

---

## 1. 本地运行

```bash
npm install
cp .env.example .env.local   # 填入 Supabase 的值
npm run dev                  # http://localhost:3000
```

| 变量 | 说明 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase > Project Settings > API > Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 同页 anon / publishable key |
| `NEXT_PUBLIC_SITE_URL` | 正式网址，例如 `https://dudu7.vercel.app` |

现在的网站不需要 service role key（客人不再在网站上提交表单）。不要把它放进任何 `NEXT_PUBLIC_` 变量。

## 2. 建 Supabase 数据库

1. 在 supabase.com 新建项目，区域选 Singapore。
2. 建表、函数、权限、Storage bucket（二选一）：
   - Supabase CLI：`supabase link --project-ref <ref>` 然后 `supabase db push`
   - 或者在 SQL Editor 里按文件名顺序执行 `supabase/migrations/` 下的 4 个文件。
3. 在 SQL Editor 执行 `supabase/seed.sql`：价格、6 种道具（含中文名）、三个时段、联系方式、拍摄设备、预约须知。**不执行这一步网站会报缺少价格配置。**
4. Authentication > Providers > Email：**关闭 “Allow new users to sign up”**。
5. 创建管理员：Authentication > Users > Add user（邮箱 + 密码），然后改好邮箱执行 `scripts/make-admin.sql`。

## 3. 部署到 Vercel

1. 代码推到 GitHub，在 Vercel 导入仓库（自动识别 Next.js）。
2. Settings > Environment Variables 填入第 1 节的 3 个变量（Production 和 Preview）。
3. Deploy，然后在 `/admin/login` 登录。
4. Supabase > Authentication > URL Configuration 把 Site URL 设成正式网址。

## 4. 日常运营（不用改代码）

| 要做的事 | 在哪里 |
|---|---|
| 看经营情况 | `/admin` Overview：本月/今年实际收入、单数、客单价、近 12 个月收入、待填金额的拍摄、即将到来的拍摄、室内外/人数/时段/道具分布、实际收费与估价的差 |
| 客人付定金后录入预约 | Overview 或 Bookings 右上角 New booking，或 `/admin/calendar` 点空时段的「+ New booking」。保存即锁定时段 |
| 拍完填实际收费 | Overview 顶部的提醒，或点进预约 → After the shoot → 填金额（可加备注）→ Complete booking。填错可以 Change amount，改动记在历史里 |
| 取消预约 | 点进预约 → Cancel booking（时段释放，记录保留） |
| 关闭 / 开放时段或整天 | `/admin/calendar` |
| 上传、隐藏、排序、删除作品，管理分类 | `/admin/photos`（横图竖图都可以，排版自动适应） |
| 改价格、时长范围、定金 | `/admin/pricing` |
| 道具：英文名（计算器卡片）、中文名（价目表）、价格、照片、停用 | `/admin/props`（照片 JPEG/PNG/WebP，4 MB 以内，按 4:3 显示） |
| 改 WhatsApp、小红书、拍摄设备、预约须知、NUS/NTU 福利 | `/admin/settings`。设备和须知一行一条；留空的栏目前台不显示 |

## 5. 业务规则在代码里的位置

- **价格**：唯一的计算函数 `lib/pricing/calculate-price.ts`，用整数“分”计算。计算器和后台录入预约都用它；后台录入时服务端按数据库当前价格重算并保存快照。
- **预约状态**：`confirmed → completed`，或 `confirmed → cancelled`。所有变化只能通过数据库函数（`supabase/migrations/*_functions.sql`）完成：`admin_create_booking`、`complete_booking`、`update_actual_amount`、`cancel_booking`，每一步写入 `booking_events`。管理员也不能直接改预约表。
- **防重复预订**：部分唯一索引 `bookings_one_active_per_slot` 保证同一日期 + 时段最多一笔有效预约；两个人同时录入同一时段也只有一个成功。
- **金额**：`total_price` 是录入时按当时价格算的估价（快照），`actual_amount` 是拍完填的实际收费。经营分析的收入只用实际收费，按拍摄日期归到月份。
- **提前一天**：`get_public_availability()` 把今天及以前都标为不可约。后台录入不受此限制（当天还没到的时段也可以录）。
- **价格快照**：每笔预约保存 `price_snapshot` 和 `props_snapshot`，之后改价格或删道具不影响历史订单。
- **照片**：原图直接传到私有 bucket `dudu7-originals`，服务端生成 2048px 展示图和 600px 缩略图（WebP，去掉 EXIF/GPS）放进公开 bucket `dudu7-public`。前台只加载这两个版本。
- **权限**：所有表开启 RLS。访客只能读公开照片、分类、价格、启用的道具、网站设置和时段状态（不含任何客户信息）。

## 6. 测试

```bash
npm run typecheck
npm run lint
npm test               # 单元测试：价格、预约准备、经营分析、时间、图片处理
./scripts/test-db.sh   # 数据库测试：需要本机 PostgreSQL 16（initdb / pg_ctl）
```

## 7. 备份

- Supabase Pro 方案自带每日备份；Free 方案没有。
- 手动备份：`SUPABASE_DB_URL=... ./scripts/backup.sh` 生成 `backups/dudu7-日期.sql`。
- 作品原图在 Storage，建议定期在 Supabase 后台下载 `dudu7-originals`。

---

## 完成报告

### 测试结果（实际运行）
| 检查 | 结果 |
|---|---|
| `tsc --noEmit` | 通过 |
| `next lint` | 通过，0 警告 |
| `next build` | 通过 |
| 单元测试 | 43 / 43（含经营分析计算） |
| 数据库集成测试（PostgreSQL 16） | 16 / 16，含两个后台同时录入同一时段（强制重叠 + 并发 50 轮，每次只成功一笔）、填金额、改金额、取消、提前一天规则、权限 |
| 前台和后台截图 | 已人工查看；手机 390px 无横向溢出 |

### 尚未验证
连接真实 Supabase 的流程：后台登录、上传作品和道具照片、录入预约。本地没有 Supabase 的登录和存储服务，这些只做了代码和数据库层测试。部署后请走一遍：上传几张作品 → 后台录入一笔预约 → 前台日历出现已约 → 拍摄日之后填实际收费 → Overview 里出现收入。

### 需要你确认
1. **4 人价格**：原任务书测试表写 S$222，但按价目表（4 人 +$30/h，室外 +$10/h）是 (50+30+10)×3+12 = S$282，现在按价目表。如果 3 人 / 4 人不额外加收，在 `/admin/pricing` 把对应加收改成 0，价目表里那一行会自动消失。
2. 价目表现在列出了三人 +$20/h、四人 +$30/h（来自任务书），你给的图里只有双人，确认一下要不要。
3. NUS/NTU 福利、关于文字没有提供，留空隐藏。

### 已知限制
- 上传只接受 JPEG / PNG / WebP；iPhone 的 HEIC 需要先导出为 JPEG。
- 道具照片走普通上传，单张 4 MB 以内（Vercel 请求体限制）。

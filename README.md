<div align="center">

<img src="public/images/logo.png" width="112" alt="Logo of Tongi Pilot School and Girls' College">

# Tongi Pilot Alumni

**টঙ্গী পাইলট স্কুল অ্যান্ড গার্লস কলেজের প্রাক্তনদের প্ল্যাটফর্ম**

One place where seniors and juniors find each other again:<br>
reunions, clubs, jobs, mentoring, blood donors and funds, in Bangla and English.

![Laravel 12](https://img.shields.io/badge/Laravel_12-D92D20?style=flat-square&logo=laravel&logoColor=white)
![React 19](https://img.shields.io/badge/React_19-14100D?style=flat-square&logo=react&logoColor=E5A823)
![TypeScript](https://img.shields.io/badge/TypeScript-14100D?style=flat-square&logo=typescript&logoColor=E5A823)
![MySQL 8](https://img.shields.io/badge/MySQL_8-E5A823?style=flat-square&logo=mysql&logoColor=14100D)

[Run it on localhost](#run-it-on-localhost) · [Demo logins](#demo-logins) · [Take the tour](#take-the-tour) · [Features](#features) · [Problems](#if-something-goes-wrong)

<img src="docs/screenshots/home.jpg" alt="Home page: the year 1998 in giant digits with the school building showing through them">

</div>

<table>
  <tr>
    <td width="25%"><img src="docs/screenshots/phone-home.jpg" alt="Home page on a phone"></td>
    <td width="25%"><img src="docs/screenshots/phone-me.jpg" alt="A member's own page"></td>
    <td width="25%"><img src="docs/screenshots/phone-club.jpg" alt="A club's page with its meetings"></td>
    <td width="25%"><img src="docs/screenshots/phone-tickets.jpg" alt="A reunion ticket with its QR code"></td>
  </tr>
  <tr align="center">
    <td>Find your batch</td>
    <td>Your page</td>
    <td>Clubs</td>
    <td>QR ticket</td>
  </tr>
</table>

## Run it on localhost

### 1. What you need

| Program | Version | Check with |
|---|---|---|
| PHP, with `pdo_mysql`, `gd`, `mbstring`, `intl`, `zip` | 8.3 or newer | `php -v` |
| Composer | 2 | `composer -V` |
| Node.js | 22 | `node -v` |
| MySQL | 8.0 | `mysql --version` |
| Git | any | `git --version` |

> [!NOTE]
> XAMPP comes with MariaDB, not MySQL. This project has only been tested on MySQL 8.

### 2. Get the code

```bash
git clone -b build/release-1 https://github.com/beingmushfiq/tpsc-alumni.git
cd tpsc-alumni
composer install
npm install
```

### 3. Make the settings file

```bash
cp .env.example .env
php artisan key:generate
```

In the Windows Command Prompt, use `copy .env.example .env` for the first line.

### 4. Make the database

Start MySQL, then run:

```bash
mysql -u root -p -e "CREATE DATABASE tpsc_alumni CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
```

Open `.env` and fill in your own MySQL user and password:

```ini
DB_DATABASE=tpsc_alumni
DB_USERNAME=root
DB_PASSWORD=
```

### 5. Add the tables and sample data

```bash
php artisan migrate --seed
php artisan storage:link
```

### 6. Build the screens and start

```bash
npm run build
php artisan serve
```

Open **http://localhost:8000**. 🎓

To work on the screens, leave `php artisan serve` running and start `npm run dev` in a second terminal. Changes then show at once.

To start again with fresh sample data:

```bash
php artisan migrate:fresh --seed
```

> [!CAUTION]
> `migrate:fresh` deletes everything in the database first.

## Demo logins

The password for every demo login is **`12345678`**.

| Who | Username | Or mobile number | Log in at | Can do |
|---|---|---|---|---|
| **Super Admin** | `Super Admin` | `01700000001` | [/superadmin-login](http://localhost:8000/superadmin-login) | Everything, including the CMS and payments |
| **Alumni member** | `Mushfiq` | `01700000002` | [/login](http://localhost:8000/login) | Batch of 2016, the normal member view |
| **Batch representative** | `Mahbub` | `01700000003` | [/login](http://localhost:8000/login) | Approves the batch of 2005 |
| **Gate volunteer** | `Tanvir` | `01700000004` | [/login](http://localhost:8000/login) | Scans tickets at the gate |
| **Treasurer** | `Nasrin` | `01700000005` | [/login](http://localhost:8000/login) | Checks payments, already has two tickets |

> [!WARNING]
> These logins are public. They are made only by the sample data, which refuses to run unless `APP_ENV=local` (or `testing`). Never copy a localhost database to a live site.

**Joining as a new member?** No SMS is sent on localhost. The code is written to the end of `storage/logs/laravel.log`.

All people, amounts and payment numbers in the sample data are made up. Do not send money to them.

## Take the tour

This follows one reunion ticket from start to finish. Use two browsers, or one normal and one private window.

1. **Register.** Log in as `Mushfiq`, open **Reunion**, and choose who is coming.
2. **Pay.** Type any transaction ID, such as `TEST12345`, and a mobile number.
3. **Confirm the payment.** In the other window, log in as `Super Admin`, open [/money](http://localhost:8000/money), and press **It matches**.
4. **See the ticket.** Back as `Mushfiq`, open [/tickets](http://localhost:8000/tickets). The QR code is there.
5. **Enter the gate.** Log in as `Tanvir`, open [/gate](http://localhost:8000/gate), and scan the code or find the name.
6. **Try the same ticket again.** The gate refuses it, because each ticket works once.

Then open [/cms](http://localhost:8000/cms) as `Super Admin`, change a heading on the home page, and press **Publish**.

## Features

Every module can be switched on or off in the CMS, with a choice of who sees it. On a new site most of them start off. The sample data switches them all on.

### For members

| | Module | What it does |
|---|---|---|
| 👋 | **Joining** | Mobile number and SMS code, batch, profile, photo. A batch representative approves each classmate. |
| 🎟️ | **Reunion** | Register yourself, a spouse, children and guests. T-shirt sizes, food, and a QR ticket for each person. |
| 📅 | **Events** | Free or paid events, guests, seat limits, tickets and refunds. |
| 🎭 | **Clubs** | Language, literature, skills and more. Meetings, courses, attendance, materials and certificates anyone can check. |
| 🤝 | **Mentoring** | Seniors offer a topic, juniors ask for help. |
| ❓ | **Questions** | An open board where any member can ask and answer. |
| 💼 | **Jobs** | Members post openings they know of. Filters, alerts and closing dates. |
| 🩸 | **Blood bank** | A request alerts matching donors nearby. A donor's number is shared only after they agree. |
| 💛 | **Giving** | Scholarship and emergency funds with public accounts, and private requests for help. |
| ⭐ | **Membership** | Free for every approved member, with optional yearly or lifetime membership. |
| 📖 | **Souvenir** | Members send writing and old photos. A super admin approves each one. |
| 🏫 | **Batches** | Member directory, batch pages and remembrance. |
| 🔒 | **Privacy** | Contact details stay hidden until the member shares them. Members can download or delete their data. |

### For the committee

| | Tool | What it does |
|---|---|---|
| 🎨 | **CMS** | Edit pages beside a live preview. Change the logo, colours, fonts, forms, SMS texts, notices and ticket design. Draft, preview, publish, and go back to an older version. |
| 💰 | **Payments** | bKash and Nagad payments checked by transaction ID. Refunds and Excel lists. |
| ✅ | **Approvals** | New members, batch representatives, writing and photos. |
| 🚪 | **Gate** | Phone camera scanning. One scan for each ticket, with T-shirts and food coupons ticked off. |
| 👥 | **Roles** | Super admin, treasurer, event manager, batch representative and gate volunteer. |

The **বাংলা | English** button is at the top of every screen, on phones and laptops.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/cms.jpg" alt="The CMS with the home page in a live preview"></td>
    <td width="50%"><img src="docs/screenshots/money.jpg" alt="The treasurer's list of payments to check"></td>
  </tr>
  <tr align="center">
    <td>CMS</td>
    <td>Payments to check</td>
  </tr>
</table>

### Not ready yet

- Google sign-in
- Sending real SMS
- Automatic bKash and Nagad payments

## For developers

| Part | Made with |
|---|---|
| Server | Laravel 12, PHP |
| Screens | React 19 and TypeScript, through Inertia |
| Database | MySQL 8 |
| Build | Vite |

```text
app/            Controllers, models, services, and the CMS in app/Site
config/         Starting content in site_defaults.php, reunion limits, districts
database/       schema/ holds the tables as SQL, seeders/ the sample data
lang/           Every text on the screens, in Bangla and English
prototype/      A version on sample data that runs in the browser alone
resources/      React screens and styles
routes/web.php  Every address
tests/          Automatic tests
```

**Tests** use their own database, which they empty each time:

```bash
mysql -u root -p -e "CREATE DATABASE tpsc_alumni_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
php artisan test
```

**Before a commit:**

```bash
vendor/bin/pint
npm run format
npm run types
npm run lint
```

## If something goes wrong

| You see | Try this |
|---|---|
| `Access denied for user` | Check `DB_USERNAME` and `DB_PASSWORD` in `.env`. |
| `Unknown database` | Do step 4 again. |
| `could not find driver` | Switch on `extension=pdo_mysql` in `php.ini`. |
| `Vite manifest not found` | Run `npm run build`. |
| `No application encryption key` | Run `php artisan key:generate`. |
| Pictures added in the CMS do not show | Run `php artisan storage:link`. |
| Port 8000 is in use | Run `php artisan serve --port=8001`. |
| A change in `.env` does nothing | Run `php artisan config:clear`, then start the server again. |

## On a live server

Do not add the sample data. Set these in `.env`:

```ini
APP_ENV=production
APP_DEBUG=false
APP_URL=https://your-domain.com
```

Then:

1. Run `php artisan migrate --force`, without `--seed`.
2. Join on the site with your own number, then make yourself super admin. The command asks for a password of at least 12 characters.

   ```bash
   php artisan tpsc:admin 01XXXXXXXXX --username="your-name"
   ```

3. Let cron run `php artisan schedule:run` every minute, for the daily reminders.

Joining needs real SMS, so that has to be connected before launch. Check [where each picture came from](docs/image-sources.md) as well.

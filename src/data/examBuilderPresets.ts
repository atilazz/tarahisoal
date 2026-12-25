import {
  DEFAULT_ENGLISH_FONT,
  DEFAULT_PERSIAN_FONT,
  getCurrentAcademicYear,
  getCurrentPersianDatePrefix,
  getCurrentPersianDateString,
  type ExamHeaderConfig,
  type ExamQuestion,
  type OptionStyle,
} from '../types/examBuilder.ts';
import {
  TENTH_EXAM1_Q1_IMAGES,
  TENTH_EXAM2_Q1_IMAGES,
} from './tenthExamImages.ts';

const AUTO_ACADEMIC_YEAR = getCurrentAcademicYear();
const AUTO_DATE_PREFIX = getCurrentPersianDatePrefix();
const AUTO_DATE_TODAY = getCurrentPersianDateString();

export interface ExamPreset {
  id:
    | 'sarbarg'
    | 'amali'
    | 'teory'
    | 'ninth_english'
    | 'eighth_english'
    | 'tenth_english_1'
    | 'tenth_english_2';
  label: string;
  header: ExamHeaderConfig;
  questions: ExamQuestion[];
}

export const PRESET_SARBARG: ExamPreset = {
  id: 'sarbarg',
  label: 'سربرگ خالی (نمونه ۱)',
  header: {
    provinceOffice: 'اداره کل آموزش و پرورش شهرستانهای استان تهران',
    districtOffice: 'مدیریت آموزش و پرورش شهرستان ملارد',
    schoolAndShift: 'هنرستان کاردانش کارآفرینان – نوبت صبح',
    examTitleAndYear: `امتحان پودمان اول سال تحصیلی ${AUTO_ACADEMIC_YEAR}`,
    courseName: '',
    gradeLevel: '',
    fieldOfStudy: '',
    teacherName: 'آقای رستمی',
    examDate: AUTO_DATE_TODAY,
    startTime: '',
    duration: '۹۰ دقیقه',
    totalPages: '۱',
    pageNumber: '۱',
    persianFont: DEFAULT_PERSIAN_FONT,
    englishFont: DEFAULT_ENGLISH_FONT,
    seatLabel: 'شماره صندلی',
    stampText: 'محل مهر مدرسه',
    footerMessage: 'موفق و پیروز باشید',
    showGraderRow: true,
    graderRowMode: 'double',
    repeatHeaderOnPages: false,
    headerRepeatMode: 'first',
  },
  questions: [
    {
      id: 's-1',
      prompt: '',
      codeBlock: '',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۵۰',
      blankLines: 14,
    },
  ],
};

export const PRESET_AMALI: ExamPreset = {
  id: 'amali',
  label: 'امتحان عملی طراحی سایت (نمونه ۲)',
  header: {
    provinceOffice: 'اداره کل آموزش و پرورش شهرستانهای استان تهران',
    districtOffice: 'مدیریت آموزش و پرورش شهرستان ملارد',
    schoolAndShift: 'هنرستان کاردانش هدف ۲ – نوبت عصر',
    examTitleAndYear: `امتحانات نوبت اول سال تحصیلی ${AUTO_ACADEMIC_YEAR}`,
    courseName: '',
    gradeLevel: '',
    fieldOfStudy: '',
    teacherName: 'آقای رستمی',
    examDate: AUTO_DATE_TODAY,
    startTime: '',
    duration: '۹۰ دقیقه',
    totalPages: '۱',
    pageNumber: '۱',
    seatLabel: 'شماره صندلی',
    stampText: 'محل مهر مدرسه',
    footerMessage: 'موفق و پیروز باشید',
    showGraderRow: true,
    graderRowMode: 'double',
    repeatHeaderOnPages: false,
    headerRepeatMode: 'first',
    persianFont: DEFAULT_PERSIAN_FONT,
    englishFont: DEFAULT_ENGLISH_FONT,
  },
  questions: [
    {
      id: 'a-1',
      prompt:
        'یک آرایه ی ۱۵۰ عضوی از اعداد بخش پذیر بر ۹ بین اعداد ۳۰۰-۴۰۰۰ ایجاد کنید و سپس آرایه را در جدول با یک خانه نمایش دهید؟',
      codeBlock: '',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲۰',
      blankLines: 0,
    },
    {
      id: 'a-2',
      prompt:
        'تابعی بنویسید که کوچکترین و بزرگترین عدد آرایه ای زیر را بدست آورده و سپس کوچکترین و بزرگترین عدد بدست آمده را با هم جمع کند سپس در برنامه از آن استفاده کند و کوچکترین عدد و بزرگترین عدد بدست آمده و مجموع هر دو آنها را چاپ کند.',
      codeBlock: '$arr = array(35, 45, 32, 74, 16, 12, 19, 44, 123, 46, 5, 18, 19, 22);',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۳۰',
      blankLines: 1,
    },
    {
      id: 'a-3',
      prompt:
        'یک فرم ثبت نام شامل اطلاعات (نام، نام خانوادگی، سن، آدرس، عکس) ایجاد کنید. سپس اطلاعات را از کاربر گرفته پردازش کنید و در خروجی به صورت یک جدول شامل تمامی اطلاعات فوق چاپ کنید. کاربر بتواند چندین بار فرم را پر کند و همه اطلاعات نمایش داده شوند.\nنکته ۱: اطلاعات داخل فایل متنی ذخیره شوند.\nنکته ۲: عکس را پس از آپلود و دریافت در کنار فایل های اصلی پروژه ذخیره کنید.\nنکته ۳: نمایش اطلاعات خروجی در یک جدول با ۵ ستون شامل ستون هدر و داده باشد.',
      codeBlock: '',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۵۰',
      blankLines: 0,
    },
  ],
};

export const PRESET_TEORY: ExamPreset = {
  id: 'teory',
  label: 'امتحان تئوری ۲۷ سوالی (نمونه ۳)',
  header: {
    provinceOffice: 'اداره کل آموزش و پرورش شهرستانهای استان تهران',
    districtOffice: 'مدیریت آموزش و پرورش شهرستان ملارد',
    schoolAndShift: 'هنرستان کاردانش هدف ۲ – نوبت عصر',
    examTitleAndYear: `امتحانات نوبت اول سال تحصیلی ${AUTO_ACADEMIC_YEAR}`,
    courseName: '',
    gradeLevel: '',
    fieldOfStudy: '',
    teacherName: 'آقای رستمی',
    examDate: AUTO_DATE_TODAY,
    startTime: '',
    duration: '۷۰ دقیقه',
    totalPages: '۴',
    pageNumber: '۱',
    seatLabel: 'شماره صندلی',
    stampText: 'محل مهر مدرسه',
    footerMessage: 'موفق و پیروز باشید',
    showGraderRow: true,
    graderRowMode: 'double',
    repeatHeaderOnPages: false,
    headerRepeatMode: 'first',
    persianFont: DEFAULT_PERSIAN_FONT,
    englishFont: DEFAULT_ENGLISH_FONT,
  },
  questions: [
    {
      id: 't-1',
      prompt: 'PHP یک زبان برنامه نویسی سمت ........... است.',
      codeBlock: '',
      optionStyle: 'abcd_fa',
      optionLayout: 'row',
      options: ['کاربر', 'سرور', 'مشتری', 'سرویس گیرنده'],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-2',
      prompt: 'کدام گزینه، تعریف کاملتری از برنامه Apache است؟',
      codeBlock: '',
      optionStyle: 'abcd_fa',
      optionLayout: 'grid',
      options: [
        'نرم افزار برنامه نویسی PHP',
        'نرم افزار مدیریت فایل',
        'نرم افزار سرویس دهنده وب',
        'نرم افزار پیکربندی سرور',
      ],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-3',
      prompt: 'در کد زیر چند خطا وجود دارد؟',
      codeBlock: '<p><?php echo "Jame = "+3+5;?></p>\n<p><?php print_r("salam"); ></p>',
      optionStyle: 'abcd_fa',
      optionLayout: 'row',
      options: ['۱', '۲', 'بدون خطا', '۳'],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-4',
      prompt: 'کدام یک از گزینه های زیر در تعریف متغیر اشتباه می باشد؟',
      codeBlock: '',
      optionStyle: 'abcd_fa',
      optionLayout: 'row',
      options: ['$_X= 23;', '$X23=45;', '$18 = "salam";', '$_12=45;'],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-5',
      prompt: 'تایپ (نوع) متغیر روبرو کدام است؟',
      codeBlock: '$X="true";',
      optionStyle: 'abcd_fa',
      optionLayout: 'row',
      options: ['float', 'Integer', 'String', 'boolean'],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-6',
      prompt: 'خروجی کد زیر چیست؟',
      codeBlock: '<?php\nconst MIN = 100;\n$MIN = 300;\necho MIN;',
      optionStyle: 'abcd_fa',
      optionLayout: 'row',
      options: ['۳۰۰', 'برنامه خطا دارد', '۱۰۰', 'چیزی چاپ نمی کند'],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-7',
      prompt: 'خروجی برنامه زیر چیست؟',
      codeBlock: '<?php\n$x= 8;  $s=3;\n$l=6;  $d=2;\necho $x%$s*$l-$d%3;',
      optionStyle: 'abcd_fa',
      optionLayout: 'row',
      options: ['۳۰۰', '۱۷', '۱۰', '۲'],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-8',
      prompt: 'کدام یک از عملگرهای محاسباتی فقط برای اعداد صحیح کاربرد دارد؟',
      codeBlock: '',
      optionStyle: 'abcd_fa',
      optionLayout: 'row',
      options: ['/', '%', '*', '+'],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-9',
      prompt:
        'کدام یک از انواع عملگرهای زیر در PHP استفاده می شود؟\nA- عملگرهای حسابی    B- عملگرهای منطقی    C- عملگرهای آرایه    D- عملگرهای رشته ای',
      codeBlock: '',
      optionStyle: 'abcd_fa',
      optionLayout: 'row',
      options: ['C, D', 'A, B', 'A, B, C', 'A, B, C, D'],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-10',
      prompt: 'کدام یک از تابع های زیر برای مرتب سازی کلیدهای آرایه انجمنی به صورت صعودی کاربرد دارد؟',
      codeBlock: '',
      optionStyle: 'abcd_fa',
      optionLayout: 'row',
      options: ['ksort()', 'krsort()', 'asort()', 'arsort()'],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-11',
      prompt: 'خروجی برنامه زیر کدام است؟',
      codeBlock: '$Loop = 1;\nwhile ($Loop <= 5)\n{\n  echo $Loop;\n  Loop++;\n}',
      optionStyle: 'abcd_fa',
      optionLayout: 'row',
      options: ['۱۲۳۴۵', '۰۱۲۳۴۵', 'خطا دارد', 'حلقه بی نهایت'],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-12',
      prompt: 'خروجی برنامه زیر را مشخص کنید؟',
      codeBlock: '$Loop = 6;\nwhile ($Loop <= 10, $Loop++)\n{\n  echo $Loop;\n}',
      optionStyle: 'abcd_fa',
      optionLayout: 'row',
      options: ['خطا دارد', '۶۷۸۹۱۰', '۷۸۹۱۰', '۷۹'],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-13',
      prompt: 'در PHP حلقه .............. برای نمایش آرایه استفاده دارد.',
      codeBlock: '',
      optionStyle: 'abcd_fa',
      optionLayout: 'row',
      options: ['for', 'foreach', 'while', 'همه موارد'],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-14',
      prompt: 'خروجی کد زیر چیست؟',
      codeBlock: '$str="96.5";\n$num = intval($str);\nvar_dump($num);',
      optionStyle: 'abcd_fa',
      optionLayout: 'row',
      options: ['int(96)', 'string(2)"96"', 'string(3)"96.5"', 'int(96.5)'],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-15',
      prompt: 'خروجی کد روبرو چیست؟',
      codeBlock: '$str="Man Az Term Do Shoroa Mikonam";\n$p=strpos($str, \'ho\');\necho $p;',
      optionStyle: 'abcd_fa',
      optionLayout: 'row',
      options: ['source', '۱۲', '۱۶', 'true'],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-16',
      prompt: 'کاربرد تابع implode در PHP چیست؟',
      codeBlock: '',
      optionStyle: 'abcd_fa',
      optionLayout: 'auto',
      options: [
        'الحاق عناصر رشته و تولید آرایه',
        'الحاق عناصر آرایه و تولید رشته',
        'شکستن یک رشته براساس یک جداکننده و تولید آرایه',
        'شکستن یک آرایه براساس یک جداکننده و تولید رشته',
      ],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-17',
      prompt: 'کدام تابع برای کار با آرایه ها استفاده نمی شود؟',
      codeBlock: '',
      optionStyle: 'abcd_fa',
      optionLayout: 'row',
      options: ['count', 'sizeof', 'strlen', 'الف و ب'],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-18',
      prompt: 'تابع empty($name) چه کاربردی دارد؟',
      codeBlock: '',
      optionStyle: 'abcd_fa',
      optionLayout: 'auto',
      options: [
        'خالی کردن پارامتر ورودی',
        'برگرداندن مقدار false در صورت خالی بودن پارامتر ورودی',
        'برگرداندن مقدار true در صورت خالی بودن پارامتر ورودی',
        'هیچکدام',
      ],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-19',
      prompt: 'خروجی کد زیر کدام است؟',
      codeBlock:
        '$NUM1 = 75; $NUM2 = 25; $NUM3 = 0;\nfunction sum()\n{\n  $NUM1 = 10;\n  $NUM2 = 20;\n  $GLOBALS[\'NUM3\'] = $GLOBALS[\'NUM1\'] + $GLOBALS[\'NUM2\'];\n  $NUM3 = $NUM1 + $NUM2;\n  echo $NUM3 ."->";\n}\nsum();\necho $NUM3 . " ";',
      optionStyle: 'abcd_fa',
      optionLayout: 'row',
      options: ['30->30', '30->100', '100->30', '0->30'],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-20',
      prompt: 'آیا توابع $_POST و $_GET برای دریافت داده پس از ارسال فرم HTML استفاده می شود؟',
      codeBlock: '',
      optionStyle: 'abcd_fa',
      optionLayout: 'row',
      options: ['فقط $_POST', 'فقط $_GET', 'هر دو استفاده می شوند', 'هیچکدام'],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-21',
      prompt: 'خروجی کد زیر کدام است؟',
      codeBlock: 'const COUNTRY = "IRAN";\nfunction fun()\n  { echo COUNTRY; }\nfun();',
      optionStyle: 'abcd_fa',
      optionLayout: 'row',
      options: ['IRAN', '۰', 'خطا', 'هیچکدام'],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-22',
      prompt:
        'کدام توابع زیر برای مدیریت فایل استفاده می شوند؟\nA- Fopen()    B- fclose()    C- fgets()    D- fgetstr()',
      codeBlock: '',
      optionStyle: 'abcd_fa',
      optionLayout: 'row',
      options: ['A, B', 'C, B', 'C, D, A, B', 'A, B, C'],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-23',
      prompt: 'کدام یک از توابع زیر برای بررسی انتهای فایل استفاده می شود؟',
      codeBlock: '',
      optionStyle: 'abcd_fa',
      optionLayout: 'row',
      options: ['eof', 'end_of_file', 'feof', 'endoffile'],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-24',
      prompt:
        'برای باز کردن فایل بصورتی که با حفظ محتویات قبلی بتوانیم متن را به انتهای آن اضافه کنیم کدام گزینه صحیح است؟',
      codeBlock: '',
      optionStyle: 'abcd_fa',
      optionLayout: 'grid',
      options: [
        "fopen($file, 'r')",
        "fopen($file, 'w')",
        "fopen($file, 'a')",
        "fopen($file, 'x')",
      ],
      score: '۳',
      blankLines: 0,
    },
    {
      id: 't-25',
      prompt: 'یک تابع بنویسید که دو ورودی عددی بگیرد، آنها را جمع کرده و مقدار جمع را برگرداند؟',
      codeBlock: '',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۴',
      blankLines: 4,
    },
    {
      id: 't-26',
      prompt: 'تفاوت توابع include و require را همراه با تعریف هر دو تابع ذکر کنید؟',
      codeBlock: '',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۴',
      blankLines: 4,
    },
    {
      id: 't-27',
      prompt:
        'فرض کنید یک عکس و یک فایل متنی از طریق فرم زیر بصورت فایل بارگذاری شده اند، با پردازش فرم زیر عکس و فایل را ذخیره و سپس نمایش دهید. (فقط فایل هندل رو بنویسید، نحوه نمایش و استایل دهی مهم نیست فقط چاپ شوند)',
      codeBlock:
        '<form method="post" enctype="multipart/form-data" action="handle.php">\n  <input type="file" name="ax">\n  <input type="file" name="text">\n</form>',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲۰',
      blankLines: 8,
    },
  ],
};

export const PRESET_NINTH_ENGLISH: ExamPreset = {
  id: 'ninth_english',
  label: 'آزمون زبان انگلیسی پایه نهم — نوبت اول (استاندارد)',
  header: {
    headerTemplate: 'highschool',
    provinceOffice: 'اداره کل آموزش و پرورش استان',
    districtOffice: 'مدیریت آموزش و پرورش شهرستان',
    schoolAndShift: 'دبیرستان دوره اول – نوبت اول',
    examTitleAndYear: `آزمون نوبت اول زبان انگلیسی سال تحصیلی ${AUTO_ACADEMIC_YEAR}`,
    courseName: 'زبان انگلیسی (نهم)',
    gradeLevel: 'نهم',
    className: '',
    fieldOfStudy: 'متوسطه اول',
    teacherName: '',
    examDate: AUTO_DATE_PREFIX,
    startTime: '',
    duration: '۷۵ دقیقه',
    totalPages: '۳',
    pageNumber: '۱',
    seatLabel: 'شماره صندلی',
    stampText: 'مهر دبیرستان',
    footerMessage: 'Good Luck — موفق و پیروز باشید',
    showGraderRow: true,
    showHeader: true,
    repeatHeaderOnPages: true,
    persianFont: DEFAULT_PERSIAN_FONT,
    englishFont: DEFAULT_ENGLISH_FONT,
  },
  questions: [
    {
      id: 'n9-1',
      prompt: 'کلمه مناسب هر فلش‌کارت را از بین گزینه‌های داده شده انتخاب کنید.',
      codeBlock: '',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      tables: [
        {
          id: 'n9-t1',
          rows: 3,
          cols: 4,
          widthPercent: 100,
          align: 'center',
          headerRow: true,
          cells: [
            ['۱) چمدان بستن برای سفر', '۲) پسر ناراحت و غمگین', '۳) کنترل گذرنامه', '۴) شخصیت شوخ و خنده‌دار'],
            [
              'buy a ticket / fill out the form / pack for a trip',
              'rude / clever / upset',
              'Check the passport / Exchange money / Pay toll',
              'funny / friendly / cruel',
            ],
            ['پاسخ: ................', 'پاسخ: ................', 'پاسخ: ................', 'پاسخ: ................'],
          ],
        },
      ],
      answer: {
        kind: 'blanks',
        blankAnswers: ['pack for a trip', 'upset', 'Check the passport', 'funny'],
      },
    },
    {
      id: 'n9-2',
      prompt: 'جاهای خالی جدول زیر را با توجه به صفات شخصیتی داده شده کامل کنید.\nکلمات: polite  –  rude  –  clever  –  selfish',
      codeBlock: '',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      tables: [
        {
          id: 'n9-t2',
          rows: 2,
          cols: 5,
          widthPercent: 100,
          align: 'center',
          headerRow: false,
          cells: [
            ['Positive (+)', 'kind', '................', 'hard-working', '................'],
            ['Negative (-)', '................', 'talkative', '................', 'careless'],
          ],
        },
      ],
      answer: {
        kind: 'descriptive',
        answerText: 'Positive (+): polite, clever  |  Negative (-): rude, selfish',
      },
    },
    {
      id: 'n9-3',
      prompt: 'با توجه به موقعیت‌های زیر به سوالات پاسخ کامل انگلیسی دهید.\n(۱: سفر با قطار — ۲: دوستی مهربان و کمک‌کننده)',
      codeBlock: "1. How is Paul travelling?\n   ..............................................................\n2. What's your friend like?\n   ..............................................................",
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      answer: {
        kind: 'descriptive',
        answerText: '1) He is travelling by train.\n2) He is kind and helpful.',
      },
    },
    {
      id: 'n9-4',
      prompt: 'کلمه ناهماهنگ در هر ردیف را مشخص کنید.',
      codeBlock: 'A) kind – angry – patient – clever – lazy\nB) ticket – map – hotel – rude – passport',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۱',
      blankLines: 0,
      answer: {
        kind: 'blanks',
        blankAnswers: ['A) angry', 'B) rude'],
      },
    },
    {
      id: 'n9-5',
      prompt: 'پاسخ مناسب را از داخل پرانتز انتخاب کنید.',
      codeBlock:
        "a) My classmate is not talkative. He is a .......... boy. (quiet – selfish – brave)\nb) He is buying a .......... to Mashhad. (gift – ticket – passport)\nc) They are ............ here for a week. (traveling – staying – changing)\nd) My brother's (ride – riding) a bicycle in this picture.\ne) There (is – are) many cars in this picture.\nf) We are ............ money at the airport. (exchanging – buying – filling)",
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۱/۵',
      blankLines: 0,
      answer: {
        kind: 'blanks',
        blankAnswers: ['a) quiet', 'b) ticket', 'c) staying', 'd) riding', 'e) are', 'f) exchanging'],
      },
    },
    {
      id: 'n9-6',
      prompt: 'جاهای خالی را با لغات داده شده کامل کنید.\nکلمات: polite – exchange – setting – boarding – careful – checking – cooking – reading',
      codeBlock:
        "1. My brother isn't a rude boy. He's ................ .\n2. I don't have enough dollars. I need to ................ money.\n3. Nasrin always helps her mom. She's ................ the table now.\n4. Now they're ................ the plane at the airport.\n5. I'm not a ................ person. I usually forget important things.\n6. That German tourist is ................ the map now.\n7. My mother is ................ the New Year meal.\n8. My grandfather is ................ poems of Hafez now.",
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      answer: {
        kind: 'blanks',
        blankAnswers: ['polite', 'exchange', 'setting', 'boarding', 'careful', 'checking', 'cooking', 'reading'],
      },
    },
    {
      id: 'n9-7',
      prompt: 'برای هر کدام از کلمات زیر یک متضاد (Opposite) بنویسید.',
      codeBlock: '1. take off  ≠  ........................          2. check in  ≠  ........................',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۰/۵',
      blankLines: 0,
      answer: {
        kind: 'blanks',
        blankAnswers: ['land', 'check out'],
      },
    },
    {
      id: 'n9-8',
      prompt: 'در هر سوال گزینه صحیح را انتخاب کنید.',
      codeBlock:
        "1) There is a red table in the kitchen. The .............. are red too.\n   a) table's legs      b) table of the legs      c) legs of the table      d) color of the chair\n2) The plane .................... .\n   a) are landing       b) land                   c) doesn't takes off      d) is taking off\n3) We are at the hotel. My father is .............. out the reservation form.\n   a) filling           b) checking               c) booking                d) talking\n4) What .................. tonight?\n   a) you do            b) are you doing          c) he is doing            d) he doing",
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      answer: {
        kind: 'descriptive',
        answerText: '1) c (legs of the table)  |  2) d (is taking off)  |  3) a (filling)  |  4) b (are you doing)',
      },
    },
    {
      id: 'n9-9',
      prompt: 'با کلمات درهم‌ریخته زیر جملات صحیح بسازید.',
      codeBlock:
        '1) are / they / interested / in / travelling / around the world / .\n   ..........................................................................\n2) form / my father / a reservation / filling out / is / ?\n   ..........................................................................',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      answer: {
        kind: 'descriptive',
        answerText: '1) They are interested in travelling around the world.\n2) Is my father filling out a reservation form?',
      },
    },
    {
      id: 'n9-10',
      prompt: "جاهای خالی را با رابطه مالکیت ('s یا of) کامل کنید.",
      codeBlock:
        '1. Kate ........ scarf                 2. The door ........ the room.\n3. Teacher ........ office             4. The wheels ........ the car',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۱',
      blankLines: 0,
      answer: {
        kind: 'blanks',
        blankAnswers: ["Kate's scarf", 'The door of the room.', "Teacher's office", 'The wheels of the car'],
      },
    },
    {
      id: 'n9-11',
      prompt: 'آهنگ جملات زیر را از نظر افتان (Falling ↘) یا خیزان (Rising ↗) مشخص کنید.',
      codeBlock:
        '1. Is your brother hard-working? (..........)\n2. Where is he travelling? (..........)\n3. Are they checking the passports? (..........)\n4. What is your friend like? (..........)',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      answer: {
        kind: 'blanks',
        blankAnswers: ['خیزان (Rising ↗)', 'افتان (Falling ↘)', 'خیزان (Rising ↗)', 'افتان (Falling ↘)'],
      },
    },
    {
      id: 'n9-12',
      prompt: 'متن زیر را با دقت بخوانید و به سوالات True / False و تشریحی پاسخ دهید.',
      codeBlock:
        "I'm Yilmaz. I'm from Turkey but I'm living in Japan now. I work in a library on weekdays. I'm a student at a university in Tokyo. It's the capital city. I have some Japanese friends here. They are very kind and polite. We play football on weekends.\n\nA) True (T) or False (F):\n1) He is not Japanese. (......)      2) He works at a university. (......)\n\nB) Answer the questions completely:\n3) Is he living in Turkey now?  ................................................\n4) What are his friends like?   ................................................",
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      answer: {
        kind: 'descriptive',
        answerText: '1) T  |  2) F  |  3) No, he is living in Japan now.  |  4) They are very kind and polite.',
      },
    },
  ],
};

export const PRESET_EIGHTH_ENGLISH: ExamPreset = {
  id: 'eighth_english',
  label: 'آزمون زبان انگلیسی پایه هشتم — نوبت اول (استاندارد)',
  header: {
    headerTemplate: 'highschool',
    provinceOffice: 'اداره کل آموزش و پرورش استان لرستان',
    districtOffice: 'مدیریت آموزش و پرورش شهرستان الیگودرز',
    schoolAndShift: 'دبیرستان دوره اول – نوبت عصر',
    examTitleAndYear: `آزمون نوبت اول زبان انگلیسی سال تحصیلی ${AUTO_ACADEMIC_YEAR}`,
    courseName: 'زبان انگلیسی (هشتم)',
    gradeLevel: 'هشتم',
    className: '',
    fieldOfStudy: 'متوسطه اول',
    teacherName: '',
    examDate: AUTO_DATE_PREFIX,
    startTime: '',
    duration: '۶۰ دقیقه',
    totalPages: '۲',
    pageNumber: '۱',
    seatLabel: 'شماره صندلی',
    stampText: 'مهر دبیرستان',
    footerMessage: 'GOOD LUCK — موفق و پیروز باشید',
    showGraderRow: true,
    showHeader: true,
    repeatHeaderOnPages: true,
    persianFont: DEFAULT_PERSIAN_FONT,
    englishFont: DEFAULT_ENGLISH_FONT,
  },
  questions: [
    {
      id: 'n8-1',
      prompt: 'کلمه مناسب هر فلش‌کارت را از بین دو گزینه انتخاب کنید.',
      codeBlock: '',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      tables: [
        {
          id: 'n8-t1',
          rows: 3,
          cols: 4,
          widthPercent: 100,
          align: 'center',
          headerRow: true,
          cells: [
            ['۱) نقشه ایران', '۲) چرخ خرید', '۳) دیدار اقوام', '۴) مطالعه درس'],
            ['Iran / Iranian', 'play sports / go shopping', 'Visit relatives / Climb mountain', 'relax / study lesson'],
            ['پاسخ: ............', 'پاسخ: ............', 'پاسخ: ............', 'پاسخ: ............'],
          ],
        },
      ],
      answer: {
        kind: 'blanks',
        blankAnswers: ['Iran', 'go shopping', 'Visit relatives', 'study lesson'],
      },
    },
    {
      id: 'n8-2',
      prompt: 'ملیت مربوط به هر کشور را بسازید و در ستون مناسب جدول قرار دهید.\nکشورها: Italy / Japan / Brazil / China / Spain / Iraq / England / Pakistan',
      codeBlock: '',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      tables: [
        {
          id: 'n8-t2',
          rows: 3,
          cols: 4,
          widthPercent: 100,
          align: 'center',
          headerRow: true,
          cells: [
            ['-ian', '-ish', '-ese', '-i'],
            ['', '', '', ''],
            ['', '', '', ''],
          ],
        },
      ],
      answer: {
        kind: 'descriptive',
        answerText: '-ian: Italian, Brazilian  |  -ish: Spanish, English  |  -ese: Japanese, Chinese  |  -i: Iraqi, Pakistani',
      },
    },
    {
      id: 'n8-3',
      prompt: 'هر پاسخ در ستون دوم را به سوال مربوط به آن در ستون اول وصل کنید.',
      codeBlock: '',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      tables: [
        {
          id: 'n8-t3',
          rows: 5,
          cols: 2,
          widthPercent: 100,
          align: 'center',
          headerRow: true,
          cells: [
            ['ستون اول (سوال‌ها)', 'ستون دوم (پاسخ‌ها)'],
            ['1. Is he from Spain?', 'a) I go to school.'],
            ['2. When do you go to library?', "b) They're from England."],
            ['3. Where are they from?', 'c) On Monday afternoons.'],
            ['4. What do you do every morning?', 'd) Yes, he is.'],
          ],
        },
      ],
      answer: {
        kind: 'descriptive',
        answerText: '1 → d  |  2 → c  |  3 → b  |  4 → a',
      },
    },
    {
      id: 'n8-4',
      prompt: 'کلمه ناهماهنگ را علامت بزنید.',
      codeBlock: 'A) African – Asian – America – European\nB) go shopping – play sports – relax – Friday',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۱',
      blankLines: 0,
      answer: {
        kind: 'blanks',
        blankAnswers: ['A) America', 'B) Friday'],
      },
    },
    {
      id: 'n8-5',
      prompt: 'معادل انگلیسی و فارسی کلمات داده شده را در جدول بنویسید.',
      codeBlock: '',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      tables: [
        {
          id: 'n8-t5',
          rows: 4,
          cols: 2,
          widthPercent: 90,
          align: 'center',
          headerRow: false,
          cells: [
            ['۱) رفتن به باشگاه', '........................'],
            ['2) Sunset', '........................'],
            ['۳) یکشنبه بعدازظهر', '........................'],
            ['4) Weekend', '........................'],
          ],
        },
      ],
      answer: {
        kind: 'blanks',
        blankAnswers: ['go to the gym', 'غروب آفتاب', 'Sunday afternoon', 'آخر هفته'],
      },
    },
    {
      id: 'n8-6',
      prompt: 'کلمه ناقص روبرو با حروف کدام گزینه کامل می‌شود؟   b - - - tiful (زیبا)',
      codeBlock: '',
      optionStyle: 'abcd_en',
      optionLayout: 'row',
      options: ['e, u, a', 'a, u, e', 'e, a, u', 'u, a, e'],
      score: '۱',
      blankLines: 0,
      answer: {
        kind: 'mcq',
        correctOption: 2,
        answerNote: 'beautiful',
      },
    },
    {
      id: 'n8-7',
      prompt: 'با توجه به جملات گزینه صحیح را از داخل پرانتز علامت بزنید.',
      codeBlock:
        '1. Mary is ................ . (Spain – French – Brazil)\n2. I ............ at home and relax. (stay – visit – play)\n3. Lucia lives in ................ now. (Iranian – Canadian – Italy)\n4. I practice climbing a ............ as a sport. (lessons – mountain – shopping)',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      answer: {
        kind: 'blanks',
        blankAnswers: ['French', 'stay', 'Italy', 'mountain'],
      },
    },
    {
      id: 'n8-8',
      prompt: 'اطلاعات شخصی خود را به زبان انگلیسی در کارت زیر وارد کنید.',
      codeBlock: '',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      tables: [
        {
          id: 'n8-t8',
          rows: 4,
          cols: 4,
          widthPercent: 100,
          align: 'center',
          headerRow: false,
          cells: [
            ['Full name:', '', 'age:', ''],
            ['job:', '', 'city:', ''],
            ['country:', '', 'nationality:', ''],
            ['Birthday:', '', 'E-mail address:', ''],
          ],
        },
      ],
      answer: {
        kind: 'descriptive',
        answerText: 'پاسخ بر اساس اطلاعات شخصی دانش‌آموز به زبان انگلیسی بررسی می‌شود.',
      },
    },
    {
      id: 'n8-9',
      prompt: 'با توجه به چرخه شبانه‌روز (Day / Night) زمان مناسب هر بخش را به انگلیسی بنویسید.',
      codeBlock:
        'A (غروب / عصر): ........................          B (طلوع / صبح): ........................\nC (ظهر): ........................                  D (بعدازظهر): ........................',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      answer: {
        kind: 'blanks',
        blankAnswers: ['Sunset / Evening', 'Sunrise / Morning', 'Noon', 'Afternoon'],
      },
    },
    {
      id: 'n8-10',
      prompt: 'در هر مکالمه گزینه صحیح را علامت بزنید.',
      codeBlock:
        "1. A: What days do you play sports?    B: ........................ .\n   a) In the mornings      b) At 9:00 a.m.      c) On Tuesdays\n2. A: What do you do in the afternoons?    B: ........................ .\n   a) Get some rest        b) I have a new car  c) Every Friday\n3. A: Are you Chinese?    B: No, I'm ........................ .\n   a) Chinese              b) a student         c) British\n4. A: Where are you from?    B: I'm from ........................ .\n   a) Country              b) Turkish           c) Canada",
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      answer: {
        kind: 'descriptive',
        answerText: '1) c (On Tuesdays)  |  2) a (Get some rest)  |  3) c (British)  |  4) c (Canada)',
      },
    },
    {
      id: 'n8-11',
      prompt: 'متن زیر را با استفاده از کلمات داده شده کامل کنید.\nکلمات: Watch – shopping – Spain – Climb',
      codeBlock:
        'My name is Jack William. I am originally from ................ but now I live in England. I go to the office every weekday. In the afternoons I go ................ . On Thursday evenings I ................ TV. On Friday morning I ................ a mountain.',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      answer: {
        kind: 'blanks',
        blankAnswers: ['Spain', 'shopping', 'Watch', 'Climb'],
      },
    },
  ],
};

export const PRESET_TENTH_ENGLISH_1: ExamPreset = {
  id: 'tenth_english_1',
  label: 'آزمون زبان انگلیسی (۱) پایه دهم فنی — سری اول (بدون سربرگ)',
  header: {
    provinceOffice: 'اداره کل آموزش و پرورش شهرستانهای استان تهران',
    districtOffice: 'مدیریت آموزش و پرورش شهرستان ملارد',
    schoolAndShift: 'دبیرستان طلوع فجر – دوره دوم متوسطه',
    examTitleAndYear: `امتحانات نوبت اول سال تحصیلی ${AUTO_ACADEMIC_YEAR}`,
    courseName: 'زبان انگلیسی (۱)',
    teacherName: '',
    examDate: AUTO_DATE_PREFIX,
    startTime: '',
    duration: '۶۰ دقیقه',
    totalPages: '۳',
    pageNumber: '۱',
    headerTemplate: 'highschool',
    gradeLevel: 'دهم فنی',
    fieldOfStudy: '',
    examShift: 'صبح / عصر',
    questionDesigner: 'خانم عاشوری',
    answerSheetText: 'دارد / ندارد',
    gradingDate: AUTO_DATE_PREFIX,
    questionsColumnTitle: 'سوالات',
    persianFont: DEFAULT_PERSIAN_FONT,
    englishFont: 'Times New Roman',
    seatLabel: 'شماره صندلی',
    stampText: 'مهر دبیرستان',
    footerMessage: 'بارم: ۲۰ نمره',
    showHeader: false,
    showGraderRow: true,
    repeatTitleOnEveryPage: true,
    repeatHeaderOnPages: false,
  },
  questions: [
    {
      id: 'en10-1-q1',
      prompt: 'هر تصویر را به جمله‌ی مناسبش وصل کنید. (نوشتن حروف مناسب زیر تصویر کافیست)',
      codeBlock: '',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      imageLayout: 'row',
      images: TENTH_EXAM1_Q1_IMAGES.map((img, i) => ({
        id: `en10-1-q1-img-${i + 1}`,
        name: `تصویر ${i + 1}`,
        dataUrl: img.dataUrl,
        sizeBytes: img.sizeBytes,
        width: 132,
        align: 'center' as const,
        caption: `${i + 1}. ............`,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
      })),
      afterImagesText:
        'A: The visitors are looking at an Iranian cheetah in the museum.\n' +
        'B: Pandas are endangered animals living in the forest.\n' +
        'C: Hurting animals is a cruel thing for humans to do.\n' +
        'D: Some people are cutting down trees in the jungle.',
      afterImagesPosition: 'below',
      answer: {
        kind: 'descriptive',
        answerText: '1: D  |  2: A  |  3: C  |  4: B',
      },
    },
    {
      id: 'en10-1-q2',
      prompt: 'املای کلمات ناقص را کامل کنید و کلمه‌های به‌هم‌ریخته را با توجه به تعریف داخل پرانتز مرتب کنید.',
      codeBlock:
        'A) Fill in the missing letters:\n' +
        '1. Nowadays, many h–nt–rs understand that killing wild animals is wrong.\n' +
        '2. Drivers must pay att–nt–on to wild animals crossing mountain roads.\n\n' +
        'B) Unscramble the words using the definitions in parentheses:\n' +
        '1) a – h – w – e – l: ........................ (It is a wild and sea animal)\n' +
        '2) i – a – n – p – l: ........................ (It is a place in nature)',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۱/۵',
      blankLines: 0,
      answer: {
        kind: 'descriptive',
        answerText: 'املا: 1. hunters  |  2. attention  —  مرتب‌سازی: 1) whale  |  2) plain',
      },
    },
    {
      id: 'en10-1-q3',
      prompt: 'جملات را با کلمات داده شده کامل کنید. یک کلمه اضافی است.',
      codeBlock:
        'A. Humans cut down trees and .................... the natural homes of wild animals.\n' +
        'B. After the big forest fire, the firefighters were happy to find three bears .....................\n' +
        'D. All .................... must take care of this planet.\n' +
        'E. Nature lovers .................... to save the Persian zebras in Tooran.',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      tables: [
        {
          id: 'en10-1-q3-wb',
          rows: 1,
          cols: 5,
          cells: [['alive', 'died out', 'hope', 'humans', 'destroy']],
          widthPercent: 100,
          align: 'center',
          headerRow: true,
        },
      ],
      answer: {
        kind: 'blanks',
        blankAnswers: ['A: destroy', 'B: alive', 'D: humans', 'E: hope'],
      },
    },
    {
      id: 'en10-1-q4',
      prompt: 'کلمه‌ی ناهماهنگ را انتخاب کنید.',
      codeBlock: '',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۰/۵',
      blankLines: 0,
      tables: [
        {
          id: 'en10-1-q4-tbl',
          rows: 2,
          cols: 5,
          cells: [
            ['1.', 'Cheetah', 'Tiger', 'Duck', 'Wolf'],
            ['2.', 'Attention', 'Danger', 'Pain', 'Mountain'],
          ],
          widthPercent: 100,
          align: 'center',
          headerRow: false,
        },
      ],
      answer: {
        kind: 'descriptive',
        answerText: '1. Duck  |  2. Mountain',
      },
    },
    {
      id: 'en10-1-q5',
      prompt: 'برای هر تعریف، کلمه‌ی صحیح را بنویسید. یک کلمه‌ی اضافی وجود دارد.',
      codeBlock:
        '1. In place of something or someone else: ...........................\n' +
        '2. The time after now: ...........................\n' +
        '3. A person: ...........................\n' +
        '4. Not many: ...........................',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      tables: [
        {
          id: 'en10-1-q5-wb',
          rows: 1,
          cols: 5,
          cells: [['future', 'instead', 'human', 'Earth', 'a few']],
          widthPercent: 100,
          align: 'center',
          headerRow: true,
        },
      ],
      answer: {
        kind: 'blanks',
        blankAnswers: ['1: instead', '2: future', '3: human', '4: a few'],
      },
    },
    {
      id: 'en10-1-q6',
      prompt: 'بهترین گزینه را انتخاب کنید.',
      codeBlock:
        '1. When the number of people in a city ...................., they need more houses and roads.\n' +
        '   a) dies out    b) increases    c) hunts    d) hears\n' +
        '2. There are only .................... Asian lions left in the wildlife, so we must take care of them.\n' +
        '   a) a few    b) anymore    c) natural    d) alive\n' +
        '3. ...................., more students have started learning about how to save wildlife.\n' +
        '   a) Recently    b) Anymore    c) Instead    d) Injured',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۱/۵',
      blankLines: 0,
      answer: {
        kind: 'descriptive',
        answerText: '1. b) increases  |  2. a) a few  |  3. a) Recently',
      },
    },
    {
      id: 'en10-1-q7',
      prompt: 'گزینه صحیح را انتخاب کنید.',
      codeBlock:
        '1. A: Oh, I forgot my pen at home!  B: Don\'t worry, I .................... lend you mine right now.\n' +
        '   a) am going to    b) will    c) going to    d) won\'t\n' +
        '2. Look at that careless driver! He is driving too fast; he .................... have an accident.\n' +
        '   a) will be    b) going to    c) is going to    d) are going to\n' +
        '3. .................... will the tourists visit Golestan Forest? — Next Friday morning.\n' +
        '   a) Where    b) Who    c) What    d) When\n' +
        '4. We love nature and wildlife. We .................... cut down any trees in this forest.\n' +
        '   a) won\'t    b) will    c) are going to    d) aren\'t',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      answer: {
        kind: 'descriptive',
        answerText: '1. b) will  |  2. c) is going to  |  3. d) When  |  4. a) won\'t',
      },
    },
    {
      id: 'en10-1-q8',
      prompt: 'شکل سوالی و منفی جملات زیر را بنویسید.',
      codeBlock:
        '1. She will pass the English exam this year.\n' +
        '   Question: ......................................................................................\n' +
        '   Negative: ......................................................................................\n' +
        '2. Mary is going to buy a new car.\n' +
        '   Question: What ........................................................................?\n' +
        '   Negative: ......................................................................................',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      answer: {
        kind: 'descriptive',
        answerText:
          '1. Q: Will she pass the English exam this year? / Neg: She will not (won\'t) pass the English exam this year.\n' +
          '2. Q: What is Mary going to buy? / Neg: Mary is not (isn\'t) going to buy a new car.',
      },
    },
    {
      id: 'en10-1-q9',
      prompt: 'پاراگراف را بخوانید و فعل درست را انتخاب کنید.',
      codeBlock:
        'Nima is a young wildlife photographer. He (works / will work) for a nature magazine in Tabriz. Every spring, he (travels / will travel) to Moghan Plain and (takes / will take) photos of birds and wild animals. Next weekend, he and his friend Reza (are going to / is going to) visit a wildlife park near Mashhad. They (will make / make) a short movie about injured animals there. Nima promises that they (won\'t / will) hurt any animals during their trip.',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۱/۵',
      blankLines: 0,
      answer: {
        kind: 'descriptive',
        answerText: 'works  |  travels  |  takes  |  are going to  |  will make  |  won\'t',
      },
    },
    {
      id: 'en10-1-q10',
      prompt:
        'الف) شکل صحیح جمع اسامی داخل پرانتز را بنویسید.  ب) شکل صحیح کلمات داخل پرانتز را انتخاب کنید (اسم عام یا خاص).',
      codeBlock:
        'A) Write the correct plural form:\n' +
        '1. A cheetah can run very fast on its strong (foot) ..................\n' +
        '2. Brave firefighters risk their (life) ................. to put out forest fires.\n' +
        '3. Two kind (man) ................. helped the injured leopard in the mountain.\n' +
        '4. Please put those heavy (box) ................. of books on the library desk.\n\n' +
        'B) Choose the correct form (Common or Proper noun):\n' +
        'My friend (Kaveh / kaveh) lives near the (Persian / persian) Gulf. He wants to become a (Farmer / farmer) and build a safe (Home / home) for sea birds.',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      answer: {
        kind: 'descriptive',
        answerText:
          'الف: 1. feet | 2. lives | 3. men | 4. boxes  —  ب: Kaveh, Persian, farmer, home',
      },
    },
    {
      id: 'en10-1-q11',
      prompt: 'با کلمات به‌هم‌ریخته‌ی زیر یک جمله‌ی صحیح بسازید.',
      codeBlock:
        '1. are / we / protect / going to / tomorrow / the forest / .\n' +
        '.......................................................................................................................\n' +
        '2. will / where / next / go / students / the / summer / ?\n' +
        '.......................................................................................................................',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۱',
      blankLines: 0,
      answer: {
        kind: 'descriptive',
        answerText:
          '1. We are going to protect the forest tomorrow.  |  2. Where will the students go next summer?',
      },
    },
    {
      id: 'en10-1-q12',
      prompt: 'Reading Comprehension. Read the following passage carefully and answer the questions.',
      codeBlock:
        'Nature in Iran is full of wonderful wildlife, from tall mountains and green forests to wide plains. Sadly, many wild animals like the Iranian cheetah and the Persian leopard are endangered today. Some hunters hurt these beautiful animals, and humans destroy their natural homes by cutting down trees and building roads. If people do not pay attention to this serious problem, only a few of these animals will stay alive, and they will die out in the near future.\n' +
        'Hopefully, young people can make a big change. Next Friday, a group of students from Tehran are going to visit Golestan Forest to learn more about wildlife. They are going to plant new trees and talk to local men, women, and children about how to protect nature. They believe that if we take care of our planet today, the number of endangered animals will increase instead of decreasing.\n\n' +
        'A. Put True (T) or False (F).\n' +
        '1. Humans destroy the natural homes of wild animals by cutting down trees. ( ...... )\n' +
        '2. The students are going to visit Golestan Forest next Monday. ( ...... )\n' +
        '3. If we take care of our planet, the number of endangered animals will decrease. ( ...... )\n\n' +
        'B. Choose the best answer.\n' +
        '4. What is the passage mainly about?\n' +
        '   a) How to build roads in the mountains\n' +
        '   b) The danger to wildlife and a plan to protect nature\n' +
        '   c) Different types of trees in Tehran\n' +
        '   d) Why hunters live in Golestan Forest\n' +
        '5. What does the underlined word "their" in paragraph 1 refer to?\n' +
        '   a) hunters    b) humans    c) wild animals    d) trees\n\n' +
        'C. Answer the following questions completely.\n' +
        '6. What are the students going to do in Golestan Forest?\n' +
        '.......................................................................................................................\n' +
        '7. What will happen if people do not pay attention to this problem?\n' +
        '.......................................................................................................................',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      answer: {
        kind: 'descriptive',
        answerText:
          'A: 1. T | 2. F | 3. F  —  B: 4. b | 5. c (wild animals)  —  ' +
          'C: 6. They are going to plant new trees and talk to local people about how to protect nature. | ' +
          '7. Only a few of these animals will stay alive, and they will die out in the near future.',
      },
    },
  ],
};

export const PRESET_TENTH_ENGLISH_2: ExamPreset = {
  id: 'tenth_english_2',
  label: 'آزمون زبان انگلیسی (۱) پایه دهم — سری دوم (بدون سربرگ)',
  header: {
    provinceOffice: 'اداره کل آموزش و پرورش شهرستانهای استان تهران',
    districtOffice: 'مدیریت آموزش و پرورش شهرستان ملارد',
    schoolAndShift: 'دبیرستان طلوع فجر – دوره دوم متوسطه',
    examTitleAndYear: `امتحانات نوبت اول سال تحصیلی ${AUTO_ACADEMIC_YEAR}`,
    courseName: 'زبان انگلیسی (۱)',
    teacherName: '',
    examDate: AUTO_DATE_PREFIX,
    startTime: '',
    duration: '۶۰ دقیقه',
    totalPages: '۳',
    pageNumber: '۱',
    headerTemplate: 'highschool',
    gradeLevel: 'دهم',
    fieldOfStudy: '',
    examShift: 'صبح / عصر',
    questionDesigner: 'خانم عاشوری',
    answerSheetText: 'دارد / ندارد',
    gradingDate: AUTO_DATE_PREFIX,
    questionsColumnTitle: 'سوالات',
    persianFont: DEFAULT_PERSIAN_FONT,
    englishFont: 'Times New Roman',
    seatLabel: 'شماره صندلی',
    stampText: 'مهر دبیرستان',
    footerMessage: 'موفقیت شما آرزوی ماست — جمع: ۲۰ نمره',
    showHeader: false,
    showGraderRow: true,
    repeatTitleOnEveryPage: true,
    repeatHeaderOnPages: false,
  },
  questions: [
    {
      id: 'en10-2-q1',
      prompt: 'هر تصویر را به جمله‌ی مناسب آن وصل کنید.',
      codeBlock: '',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۱',
      blankLines: 0,
      imageLayout: 'row',
      images: TENTH_EXAM2_Q1_IMAGES.map((img, i) => ({
        id: `en10-2-q1-img-${i + 1}`,
        name: `تصویر ${i + 1}`,
        dataUrl: img.dataUrl,
        sizeBytes: img.sizeBytes,
        width: 132,
        align: 'center' as const,
        caption: `${i + 1}. ............`,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
      })),
      afterImagesText:
        'A: The heart pumps blood around the body.\n' +
        'B: They are putting out the fire in the forest.\n' +
        'C: Planets go around the Sun in different orbits.\n' +
        'D: He is helping the injured animal.',
      afterImagesPosition: 'below',
      answer: {
        kind: 'descriptive',
        answerText: '1: C  |  2: D  |  3: A  |  4: B',
      },
    },
    {
      id: 'en10-2-q2',
      prompt: 'الف) املاء کلمات ناقص را کامل کنید.  ب) کلمه‌ی صحیح را بنویسید (حروف به‌هم‌ریخته را مرتب کنید).',
      codeBlock:
        'A) Fill in the missing letters:\n' +
        '1. The Iranian cheetah is an end–nger–d animal.\n' +
        '2. Alireza is visiting an ob–erv–tory to look at the planets.\n\n' +
        'B) Unscramble the letters:\n' +
        '1) l – o – a – r – e – p – d: ........................\n' +
        '2) e – l – a – n – p – t: ........................',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      answer: {
        kind: 'descriptive',
        answerText: 'الف: 1. endangered  |  2. observatory  —  ب: 1) leopard  |  2) planet',
      },
    },
    {
      id: 'en10-2-q3',
      prompt: 'برای هر تعریف، کلمه‌ی مناسب را بنویسید. (یک کلمه اضافی است.)',
      codeBlock:
        '1. To protect someone or something from danger: ...........................\n' +
        '2. Not many; a small number of things or people: ...........................\n' +
        '3. To move someone or something from one place to another: ...........................',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۱/۵',
      blankLines: 0,
      tables: [
        {
          id: 'en10-2-q3-wb',
          rows: 1,
          cols: 4,
          cells: [['a few', 'defend', 'carry', 'future']],
          widthPercent: 100,
          align: 'center',
          headerRow: true,
        },
      ],
      answer: {
        kind: 'blanks',
        blankAnswers: ['1: defend', '2: a few', '3: carry'],
      },
    },
    {
      id: 'en10-2-q4',
      prompt: 'جملات زیر را با کلمات داده شده کامل کنید. (یک کلمه اضافی است.)',
      codeBlock:
        'A. Red blood cells carry oxygen and .................... carbon dioxide from body parts.\n' +
        'B. Humans cut down trees and .................... the natural homes of wild animals.\n' +
        'D. It is a scientific .................... that Earth goes around the Sun.\n' +
        'H. The Earth moves in its .................... around the Sun.',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۱',
      blankLines: 0,
      tables: [
        {
          id: 'en10-2-q4-wb',
          rows: 1,
          cols: 5,
          cells: [['destroy', 'nature', 'orbit', 'fact', 'collect']],
          widthPercent: 100,
          align: 'center',
          headerRow: true,
        },
      ],
      answer: {
        kind: 'blanks',
        blankAnswers: ['A: collect', 'B: destroy', 'D: fact', 'H: orbit'],
      },
    },
    {
      id: 'en10-2-q5',
      prompt: 'کلمه‌ی ناهماهنگ را پیدا کنید.',
      codeBlock: '',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۱',
      blankLines: 0,
      tables: [
        {
          id: 'en10-2-q5-tbl',
          rows: 2,
          cols: 5,
          cells: [
            ['1.', 'Mars', 'Saturn', 'Microscope', 'Jupiter'],
            ['2.', 'Die out', 'Protect', 'Hunt', 'Kill'],
          ],
          widthPercent: 100,
          align: 'center',
          headerRow: false,
        },
      ],
      answer: {
        kind: 'descriptive',
        answerText: '1. Microscope  |  2. Protect',
      },
    },
    {
      id: 'en10-2-q6',
      prompt: 'بهترین گزینه را انتخاب کنید. (واژگان)',
      codeBlock:
        '1. Gahar Lake is famous for its .................... water.\n' +
        '   a) rocky    b) clear    c) dry    d) boring\n' +
        '2. Tooran Plain is the .................... home of the Persian zebra.\n' +
        '   a) natural    b) liquid    c) daily    d) strange\n' +
        '3. Recently, families .................... more attention to nature and wildlife.\n' +
        '   a) pump    b) pay    c) hear    d) hope',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۱/۵',
      blankLines: 0,
      answer: {
        kind: 'descriptive',
        answerText: '1. b) clear  |  2. a) natural  |  3. b) pay',
      },
    },
    {
      id: 'en10-2-q7',
      prompt: 'گزینه‌ی صحیح را انتخاب کنید. (گرامر)',
      codeBlock:
        '1. Look at those dark clouds in the sky! It .................... rain soon.\n' +
        '   a) is going to    b) will be    c) going to    d) are going to\n' +
        '2. A: "I\'m about to fall asleep. I need to stay awake!"  B: "I .................... you a cup of coffee. That will help you."\n' +
        '   a) am going to make    b) am making    c) make    d) will make\n' +
        '3. Sharks are .................... whales in the ocean.\n' +
        '   a) dangerous than    b) more dangerous than    c) the most dangerous    d) most dangerous\n' +
        '4. There\'s a good film on TV tonight. Are you .................... it?\n' +
        '   a) watch    b) watched    c) will watch    d) going to watch',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      answer: {
        kind: 'descriptive',
        answerText: '1. a) is going to  |  2. d) will make  |  3. b) more dangerous than  |  4. d) going to watch',
      },
    },
    {
      id: 'en10-2-q8',
      prompt: 'شکل سوالی و منفی جملات زیر را بنویسید.',
      codeBlock:
        '1. She will pass the English exam this year.\n' +
        '   Question: ......................................................................................\n' +
        '   Negative: ......................................................................................\n' +
        '2. Mary is going to buy a new car.\n' +
        '   Question: What ........................................................................?\n' +
        '   Negative: ......................................................................................',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      answer: {
        kind: 'descriptive',
        answerText:
          '1. Q: Will she pass the English exam this year? / Neg: She will not (won\'t) pass the English exam this year.\n' +
          '2. Q: What is Mary going to buy? / Neg: Mary is not (isn\'t) going to buy a new car.',
      },
    },
    {
      id: 'en10-2-q9',
      prompt: 'پاراگراف زیر را بخوانید و شکل صحیح فعل داخل پرانتز را انتخاب کنید.',
      codeBlock:
        'Sara is a student in Tehran. She (loves / will love) nature and animals. Next week, she and her family (travel / will travel) to Golestan Forest. They (are going to / is going to) take many photos there. Sara (thinks / will think) Golestan Forest is a very beautiful place. She (knows / is going to know) that wild animals are dangerous, so they (won\'t / will) go near them.',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۱/۵',
      blankLines: 0,
      answer: {
        kind: 'descriptive',
        answerText: 'loves  |  will travel  |  are going to  |  thinks  |  knows  |  won\'t',
      },
    },
    {
      id: 'en10-2-q10',
      prompt:
        'الف) نوشتار: شکل صحیح اسامی داخل پرانتز را بنویسید.  ب) نوشتار: شکل صحیح کلمات داخل پرانتز را انتخاب کنید (اسم عام و خاص).',
      codeBlock:
        'A) Write the correct plural form:\n' +
        '1. I saw two young (woman) ................. near the lake.\n' +
        '2. There are three (bus) ................. in front of the museum.\n' +
        '3. Frank has a (child) ................. who loves animals.\n' +
        '4. We saw two wild (wolf) ................. in the zoo.\n\n' +
        'B) Choose the correct form (Common or Proper noun):\n' +
        'Mount (Damavand / damavand) is the tallest (Mountain / mountain) in (Iran / iran). Many tourists visit it to see its amazing (Nature / nature).',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      answer: {
        kind: 'descriptive',
        answerText:
          'الف: 1. women | 2. buses | 3. child | 4. wolves  —  ب: Damavand, mountain, Iran, nature',
      },
    },
    {
      id: 'en10-2-q11',
      prompt: 'با کلمات به‌هم‌ریخته‌ی زیر جملات صحیح بسازید.',
      codeBlock:
        '1. are / we / protect / going to / tomorrow / the forest / .\n' +
        '.......................................................................................................................\n' +
        '2. the Nile / longest / on Earth / is / the / river / .\n' +
        '.......................................................................................................................',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲',
      blankLines: 0,
      answer: {
        kind: 'descriptive',
        answerText:
          '1. We are going to protect the forest tomorrow.  |  2. The Nile is the longest river on Earth.',
      },
    },
    {
      id: 'en10-2-q12',
      prompt: 'درک مطلب: متن زیر را با دقت بخوانید و به سوالات پاسخ دهید.',
      codeBlock:
        'Nature in Iran is full of wonderful wildlife, from tall mountains and green forests to wide plains. Sadly, many wild animals like the Iranian cheetah and the Persian leopard are endangered today. Some hunters hurt these beautiful animals, and humans destroy their natural homes by cutting down trees and building roads. If people do not pay attention to this serious problem, only a few of these animals will stay alive, and they will die out in the near future.\n' +
        'Hopefully, young people can make a big change. Next Friday, a group of students from Tehran are going to visit Golestan Forest to learn more about wildlife. They are going to plant new trees and talk to local men, women, and children about how to protect nature. They believe that if we take care of our planet today, the number of endangered animals will increase instead of decreasing.\n\n' +
        'A. Put True (T) or False (F).\n' +
        '1. Humans destroy the natural homes of wild animals by cutting down trees. ( ...... )\n' +
        '2. The students are going to visit Golestan Forest next Monday. ( ...... )\n\n' +
        'B. Choose the best answer.\n' +
        '3. What is the passage mainly about?\n' +
        '   a) How to build roads in the mountains\n' +
        '   b) The danger to wildlife and a plan to protect nature\n' +
        '   c) Different types of trees in Tehran\n' +
        '   d) Why hunters live in Golestan Forest\n' +
        '4. What does the underlined word "their" in paragraph 1 refer to?\n' +
        '   a) hunters    b) humans    c) wild animals    d) trees\n\n' +
        'C. Answer the following questions completely.\n' +
        '5. What are the students going to do in Golestan Forest?\n' +
        '.......................................................................................................................\n' +
        '6. What will happen if people do not pay attention to this problem?\n' +
        '.......................................................................................................................',
      optionStyle: 'none',
      optionLayout: 'auto',
      options: ['', '', '', ''],
      score: '۲/۵',
      blankLines: 0,
      answer: {
        kind: 'descriptive',
        answerText:
          'A: 1. T | 2. F  —  B: 3. b | 4. c (wild animals)  —  ' +
          'C: 5. They are going to plant new trees and talk to local people about how to protect nature. | ' +
          '6. Only a few of these animals will stay alive, and they will die out in the near future.',
      },
    },
  ],
};

export const EXAM_PRESETS: ExamPreset[] = [
  PRESET_AMALI,
  PRESET_TEORY,
  PRESET_SARBARG,
  PRESET_NINTH_ENGLISH,
  PRESET_EIGHTH_ENGLISH,
  PRESET_TENTH_ENGLISH_1,
  PRESET_TENTH_ENGLISH_2,
];

/**
 * Parses pasted raw questions separated by blank lines or numbered headers (e.g. "1-" or "۱)")
 * Supports optional inline [نمره: X] or (X نمره), code blocks inside ``` or lines starting with <?php/$</,
 * and 4 options starting with الف)/ب)/ج)/د) or a)/b)/c)/d).
 */
export function parseBulkQuestions(raw: string): ExamQuestion[] {
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return [];

  const toAsciiNum = (s: string): number => {
    const ascii = s
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
    return parseInt(ascii, 10);
  };

  const allLines = normalized.split('\n');

  // 1) Detect Word-table copy-paste format: top-level numbered rows like "1\t...", "2\t...", "11\t..."
  //    (bare integer followed by TAB — distinct from sub-items like "1.\tCheetah" which have a dot before tab)
  const tabHeaderIndices: { idx: number; num: number }[] = [];
  for (let i = 0; i < allLines.length; i++) {
    const m = allLines[i].match(/^\s*([0-9۰-۹٠-٩]{1,2})\t+\s*\S/);
    if (m) {
      const n = toAsciiNum(m[1]);
      if (n >= 1 && n <= 99) {
        tabHeaderIndices.push({ idx: i, num: n });
      }
    }
  }

  let blocks: string[] = [];

  if (tabHeaderIndices.length >= 2) {
    // Keep strictly ascending top-level question numbers (handles accidental stray numbers cleanly)
    const boundaries: number[] = [];
    let lastNum = 0;
    for (const h of tabHeaderIndices) {
      if (boundaries.length === 0 || (h.num > lastNum && h.num <= lastNum + 3)) {
        boundaries.push(h.idx);
        lastNum = h.num;
      }
    }
    if (boundaries.length >= 2) {
      for (let b = 0; b < boundaries.length; b++) {
        const start = boundaries[b];
        const end = b + 1 < boundaries.length ? boundaries[b + 1] : allLines.length;
        const sliceText = allLines.slice(start, end).join('\n').trim();
        if (sliceText) blocks.push(sliceText);
      }
    }
  }

  // 2) Fallback: sequential "1- ...", "2- ..." or "سوال 1:" lines without blank lines between them
  if (blocks.length === 0) {
    const dashHeaders: { idx: number; num: number }[] = [];
    for (let i = 0; i < allLines.length; i++) {
      const m = allLines[i].match(/^\s*(?:سوال\s*)?([0-9۰-۹٠-٩]{1,2})\s*[-–:]\s+\S/);
      if (m) {
        const n = toAsciiNum(m[1]);
        if (n >= 1 && n <= 99) {
          dashHeaders.push({ idx: i, num: n });
        }
      }
    }
    const blankBlocks = normalized
      .split(/\n\s*\n+/)
      .map((b) => b.trim())
      .filter(Boolean);

    if (dashHeaders.length >= 2 && dashHeaders.length > blankBlocks.length) {
      const boundaries: number[] = [];
      let lastNum = 0;
      for (const h of dashHeaders) {
        if (boundaries.length === 0 || (h.num > lastNum && h.num <= lastNum + 2)) {
          boundaries.push(h.idx);
          lastNum = h.num;
        }
      }
      if (boundaries.length >= 2) {
        for (let b = 0; b < boundaries.length; b++) {
          const start = boundaries[b];
          const end = b + 1 < boundaries.length ? boundaries[b + 1] : allLines.length;
          const sliceText = allLines.slice(start, end).join('\n').trim();
          if (sliceText) blocks.push(sliceText);
        }
      }
    }

    if (blocks.length === 0) {
      blocks = blankBlocks;
    }
  }

  const isLinePrimarilyEnglish = (line: string): boolean => {
    const trimmed = line.trim();
    if (!trimmed) return false;
    const enChars = (trimmed.match(/[A-Za-z]/g) || []).length;
    const faChars = (trimmed.match(/[\u0600-\u06FF]/g) || []).length;
    if (faChars === 0 && enChars > 0) return true;
    if (faChars === 0 && /^[0-9.\s_\-–()?:;/'",]+$/.test(trimmed)) return true;
    return enChars >= 6 && enChars > faChars * 2;
  };

  const isCodeSyntaxLine = (trimmed: string): boolean =>
    !/[\u0600-\u06FF]/.test(trimmed) &&
    (/^<\?php|^<form|^<input|^<p|^\$|\{|\}|;$/.test(trimmed) ||
      trimmed.includes('echo ') ||
      trimmed.includes('function ') ||
      trimmed.includes('while ') ||
      trimmed.includes('for '));

  return blocks
    .map((block, index) => {
      const rawLines = block.split('\n').map((l) => l.replace(/\r/g, ''));
      let score = '۲';
      const options: [string, string, string, string] = ['', '', '', ''];
      let optionStyle: OptionStyle = 'none';

      // Clean first line: strip leading question number (tab or -/./) and optional score marker
      const cleanedLines: string[] = rawLines.map((l, idx) => {
        let line = l;
        if (idx === 0) {
          line = line.replace(/^\s*(?:سوال\s*)?[0-9۰-۹٠-٩]{1,2}(?:\t+|\s*[-.)–:]\s*)/, '').trim();
          const scoreMatch = line.match(
            /(?:\(|\[|\|)\s*(?:نمره\s*[:：]?\s*)?([\d۰-۹./]+)\s*(?:نمره|بارم)\s*(?:\)|\])?/
          );
          if (scoreMatch) {
            score = scoreMatch[1];
            line = line.replace(scoreMatch[0], '').trim();
          }
        } else {
          // Normalize interior tabs (e.g. Q4 word columns) into clean 4-space gaps
          line = line.replace(/\t+/g, '    ').replace(/\s+$/g, '');
        }
        return line;
      });

      // Detect whether this block is a composite/multi-subquestion item (e.g. Q6, Q7, Q11)
      // In composite items, NEVER rip "a) b) c) d)" out into a single 4-choice options array.
      let subNumberedCount = 0;
      let aOptionStarts = 0;
      let faOptionStarts = 0;
      for (let i = 1; i < cleanedLines.length; i++) {
        const t = cleanedLines[i].trim();
        if (/^(?:[0-9۰-۹]{1,2}[.)]|[A-C]\.)\s+/.test(t)) subNumberedCount++;
        if (/(?:^|\s)[aA]\s*[).]/.test(t)) aOptionStarts++;
        if (/(?:^|\s)الف\s*[).]/.test(t)) faOptionStarts++;
      }
      const isCompositeQuestion =
        subNumberedCount >= 2 || aOptionStarts >= 2 || faOptionStarts >= 2;

      const bodyLines: { text: string; isCodeOrEn: boolean; isBlank: boolean }[] = [];
      let inFence = false;

      for (let i = 0; i < cleanedLines.length; i++) {
        const line = cleanedLines[i];
        const trimmed = line.trim();

        if (trimmed.startsWith('```')) {
          inFence = !inFence;
          continue;
        }
        if (inFence) {
          bodyLines.push({ text: line, isCodeOrEn: true, isBlank: false });
          continue;
        }

        if (!isCompositeQuestion) {
          const faInline = line.match(
            /الف\s*[).]\s*(.+?)\s+ب\s*[).]\s*(.+?)\s+ج\s*[).]\s*(.+?)\s+د\s*[).]\s*(.+)$/
          );
          if (faInline) {
            optionStyle = 'abcd_fa';
            options[0] = faInline[1].trim();
            options[1] = faInline[2].trim();
            options[2] = faInline[3].trim();
            options[3] = faInline[4].trim();
            continue;
          }

          const enInline = line.match(
            /(?:^|\s)[aA]\s*[).]\s*(.+?)\s+[bB]\s*[).]\s*(.+?)\s+[cC]\s*[).]\s*(.+?)\s+[dD]\s*[).]\s*(.+)$/
          );
          if (enInline) {
            optionStyle = 'abcd_en';
            options[0] = enInline[1].trim();
            options[1] = enInline[2].trim();
            options[2] = enInline[3].trim();
            options[3] = enInline[4].trim();
            continue;
          }

          const faOptMatch = trimmed.match(/^(الف|ب|ج|د)\s*[).]\s*(.+)$/);
          if (faOptMatch) {
            optionStyle = 'abcd_fa';
            const idx = ['الف', 'ب', 'ج', 'د'].indexOf(faOptMatch[1]);
            if (idx >= 0) options[idx] = faOptMatch[2].trim();
            continue;
          }

          const enOptMatch = trimmed.match(/^([a-dA-D])\s*[).]\s*(.+)$/);
          if (enOptMatch) {
            optionStyle = 'abcd_en';
            const idx = ['a', 'b', 'c', 'd'].indexOf(enOptMatch[1].toLowerCase());
            if (idx >= 0) options[idx] = enOptMatch[2].trim();
            continue;
          }
        }

        if (trimmed === '') {
          bodyLines.push({ text: '', isCodeOrEn: false, isBlank: true });
          continue;
        }

        const isEnOrCode =
          isCodeSyntaxLine(trimmed) || (i > 0 && isLinePrimarilyEnglish(trimmed));
        bodyLines.push({ text: isEnOrCode ? line.trimEnd() : trimmed, isCodeOrEn: isEnOrCode, isBlank: false });
      }

      // Check if there is any Persian line AFTER an English/code line (e.g. Q2 & Q9 have two Persian sub-headings).
      // If so, keep ALL lines in exact order inside `prompt` (per-line RTL/LTR rendering handles each line cleanly!).
      // Otherwise, put leading Persian instruction(s) in `prompt` and following English/code lines in `codeBlock`.
      let sawEnOrCode = false;
      let hasPersianAfterEn = false;
      for (const item of bodyLines) {
        if (item.isBlank) continue;
        if (item.isCodeOrEn) {
          sawEnOrCode = true;
        } else if (sawEnOrCode && /[\u0600-\u06FF]/.test(item.text)) {
          hasPersianAfterEn = true;
          break;
        }
      }

      let prompt = '';
      let codeBlock = '';

      if (hasPersianAfterEn) {
        prompt = bodyLines
          .map((b) => b.text)
          .join('\n')
          .replace(/\n{3,}/g, '\n\n')
          .trim();
      } else {
        const promptLines: string[] = [];
        const codeLines: string[] = [];
        let inCodeSection = false;
        for (const item of bodyLines) {
          if (item.isBlank) {
            if (inCodeSection) codeLines.push('');
            continue;
          }
          if (item.isCodeOrEn) {
            inCodeSection = true;
            codeLines.push(item.text);
          } else if (inCodeSection) {
            codeLines.push(item.text);
          } else {
            promptLines.push(item.text);
          }
        }
        prompt = promptLines.join('\n').trim();
        codeBlock = codeLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
      }

      return {
        id: `bulk-${Date.now()}-${index}`,
        prompt,
        codeBlock,
        optionStyle,
        optionLayout: 'auto' as const,
        options,
        score,
        blankLines: 0,
      };
    })
    .filter((q) => q.prompt.length > 0 || q.codeBlock.length > 0);
}

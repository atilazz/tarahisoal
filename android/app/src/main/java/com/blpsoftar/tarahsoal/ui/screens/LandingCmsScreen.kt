package com.blpsoftar.tarahsoal.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.Save
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.blpsoftar.tarahsoal.data.LANDING_THEMES
import com.blpsoftar.tarahsoal.data.LandingSectionVisibility
import com.blpsoftar.tarahsoal.data.LandingSettings
import com.blpsoftar.tarahsoal.data.TarrahRepository
import com.blpsoftar.tarahsoal.ui.components.AnimatedEntrance
import com.blpsoftar.tarahsoal.ui.components.EduHeroBanner
import com.blpsoftar.tarahsoal.ui.components.EduLoadingBox
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import kotlinx.coroutines.launch

@Composable
private fun cmsSwitchColors() = SwitchDefaults.colors(
    checkedThumbColor = Color.White,
    checkedTrackColor = EduColors.PrimaryBlue,
    checkedBorderColor = EduColors.DeepIndigo,
    uncheckedThumbColor = Color.White,
    uncheckedTrackColor = Color(0xFF94A3B8),
    uncheckedBorderColor = Color(0xFF64748B)
)

@Composable
fun LandingCmsScreen(
    initialTab: Int = 0, // 0=themes, 1=content, 2=footer & visibility
    repository: TarrahRepository
) {
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    var tab by remember(initialTab) { mutableIntStateOf(initialTab) }
    var cfg by remember { mutableStateOf(LandingSettings()) }
    var loading by remember { mutableStateOf(true) }
    var saving by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        val res = repository.getLandingSettings()
        cfg = res.data
        loading = false
    }

    fun save() {
        saving = true
        scope.launch {
            repository.saveLandingSettings(cfg).onSuccess {
                cfg = it
                saving = false
                snackbar.showSnackbar("تنظیمات صفحه اصلی ذخیره شد")
            }.onFailure { err ->
                saving = false
                snackbar.showSnackbar(err.message ?: "خطا در ذخیره")
            }
        }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        contentWindowInsets = androidx.compose.foundation.layout.WindowInsets(0, 0, 0, 0),
        snackbarHost = { SnackbarHost(snackbar) }
    ) { padding ->
        Column(modifier = Modifier.fillMaxSize().padding(padding)) {
            TabRow(selectedTabIndex = tab) {
                Tab(selected = tab == 0, onClick = { tab = 0 }, text = { Text("تم‌ها (۶)") })
                Tab(selected = tab == 1, onClick = { tab = 1 }, text = { Text("محتوا و SEO") })
                Tab(selected = tab == 2, onClick = { tab = 2 }, text = { Text("فوتر و بخش‌ها") })
            }

            if (loading) {
                EduLoadingBox("در حال دریافت تنظیمات...")
            } else {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    item {
                        AnimatedEntrance {
                            EduHeroBanner(
                                title = "مدیریت صفحه اصلی (CMS)",
                                subtitle = "انتخاب تم، متون تبلیغاتی، لینک اپ‌ها و نمایش بخش‌های سایت",
                                badgeText = cfg.activeTemplate
                            )
                        }
                    }

                    when (tab) {
                        0 -> {
                            items(LANDING_THEMES, key = { it.id }) { theme ->
                                val selected = cfg.activeTemplate == theme.id
                                Surface(
                                    shape = RoundedCornerShape(20.dp),
                                    color = MaterialTheme.colorScheme.surface,
                                    border = BorderStroke(if (selected) 2.dp else 1.dp, if (selected) EduColors.PrimaryBlue else MaterialTheme.colorScheme.outline),
                                    modifier = Modifier.fillMaxWidth().clickable { cfg = cfg.copy(activeTemplate = theme.id) }
                                ) {
                                    Row(modifier = Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                        Row(horizontalArrangement = Arrangement.spacedBy((-6).dp)) {
                                            listOf(Color(theme.bgHex), Color(theme.primaryHex), Color(theme.accentHex)).forEach { c ->
                                                Box(
                                                    modifier = Modifier
                                                        .size(28.dp)
                                                        .clip(CircleShape)
                                                        .background(c)
                                                        .border(1.dp, Color.Gray.copy(alpha = 0.4f), CircleShape)
                                                )
                                            }
                                        }
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(theme.nameFa, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                            Text(theme.descFa, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                        }
                                        if (selected) Icon(Icons.Rounded.CheckCircle, null, tint = EduColors.PrimaryBlue)
                                        else Icon(Icons.Rounded.Palette, null, tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.5f))
                                    }
                                }
                            }
                            item {
                                SwitchRow("اجازه تغییر تم توسط بازدیدکننده", cfg.allowVisitorThemeSwitch) {
                                    cfg = cfg.copy(allowVisitorThemeSwitch = it)
                                }
                            }
                        }

                        1 -> {
                            item {
                                Surface(shape = RoundedCornerShape(20.dp), color = MaterialTheme.colorScheme.surface, border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)) {
                                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                        Text("عنوان و پیام اصلی", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                        OutlinedTextField(cfg.brandName, { cfg = cfg.copy(brandName = it) }, label = { Text("نام برند") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                                        OutlinedTextField(cfg.brandTagline, { cfg = cfg.copy(brandTagline = it) }, label = { Text("شعار کوتاه") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                                        OutlinedTextField(cfg.heroTitle, { cfg = cfg.copy(heroTitle = it) }, label = { Text("تیتر اصلی (Hero)") }, modifier = Modifier.fillMaxWidth())
                                        OutlinedTextField(cfg.heroSubtitle, { cfg = cfg.copy(heroSubtitle = it) }, label = { Text("زیرتیتر اصلی") }, minLines = 2, modifier = Modifier.fillMaxWidth())
                                        OutlinedTextField(cfg.seoTitle, { cfg = cfg.copy(seoTitle = it) }, label = { Text("عنوان SEO") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                                        OutlinedTextField(cfg.seoDescription, { cfg = cfg.copy(seoDescription = it) }, label = { Text("توضیحات SEO") }, minLines = 2, modifier = Modifier.fillMaxWidth())
                                        OutlinedTextField(cfg.bazaarUrl, { cfg = cfg.copy(bazaarUrl = it) }, label = { Text("لینک کافه‌بازار") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                                        OutlinedTextField(cfg.myketUrl, { cfg = cfg.copy(myketUrl = it) }, label = { Text("لینک مایکت") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                                        OutlinedTextField(cfg.finalCtaTitle, { cfg = cfg.copy(finalCtaTitle = it) }, label = { Text("تیتر بخش CTA پایانی") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                                        OutlinedTextField(cfg.finalCtaButton, { cfg = cfg.copy(finalCtaButton = it) }, label = { Text("متن دکمه CTA") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                                    }
                                }
                            }
                        }

                        2 -> {
                            item {
                                Surface(shape = RoundedCornerShape(20.dp), color = MaterialTheme.colorScheme.surface, border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)) {
                                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                        Text("اطلاعات تماس و شبکه‌های اجتماعی", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                        OutlinedTextField(cfg.footerAboutText, { cfg = cfg.copy(footerAboutText = it) }, label = { Text("درباره ما (فوتر)") }, minLines = 2, modifier = Modifier.fillMaxWidth())
                                        OutlinedTextField(cfg.footerPhone, { cfg = cfg.copy(footerPhone = it) }, label = { Text("تلفن پشتیبانی") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                                        OutlinedTextField(cfg.footerEmail, { cfg = cfg.copy(footerEmail = it) }, label = { Text("ایمیل") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                                        OutlinedTextField(cfg.footerAddress, { cfg = cfg.copy(footerAddress = it) }, label = { Text("آدرس") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                                        OutlinedTextField(cfg.socialTelegram, { cfg = cfg.copy(socialTelegram = it) }, label = { Text("تلگرام") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                                        OutlinedTextField(cfg.socialInstagram, { cfg = cfg.copy(socialInstagram = it) }, label = { Text("اینستاگرام") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                                        OutlinedTextField(cfg.socialEitaa, { cfg = cfg.copy(socialEitaa = it) }, label = { Text("ایتا") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                                        OutlinedTextField(cfg.socialBale, { cfg = cfg.copy(socialBale = it) }, label = { Text("بله") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                                        OutlinedTextField(cfg.footerPrivacyNote, { cfg = cfg.copy(footerPrivacyNote = it) }, label = { Text("متن کپی‌رایت و حریم خصوصی") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                                    }
                                }
                            }
                            item {
                                val v = cfg.sectionsVisibility
                                fun setV(b: LandingSectionVisibility.() -> LandingSectionVisibility) {
                                    cfg = cfg.copy(sectionsVisibility = v.b())
                                }
                                Surface(shape = RoundedCornerShape(20.dp), color = MaterialTheme.colorScheme.surface, border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)) {
                                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                        Text("نمایش بخش‌های صفحه اصلی", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                        SwitchRow("آزمایشگاه تعاملی", v.interactiveLab) { setV { copy(interactiveLab = it) } }
                                        SwitchRow("ابزارهای تخصصی", v.specializedTools) { setV { copy(specializedTools = it) } }
                                        SwitchRow("نمونه سربرگ‌ها", v.headerShowcase) { setV { copy(headerShowcase = it) } }
                                        SwitchRow("ویژگی‌ها", v.features) { setV { copy(features = it) } }
                                        SwitchRow("مراحل کار", v.steps) { setV { copy(steps = it) } }
                                        SwitchRow("اپلیکیشن موبایل", v.mobileApp) { setV { copy(mobileApp = it) } }
                                        SwitchRow("تعرفه‌ها", v.plans) { setV { copy(plans = it) } }
                                        SwitchRow("نظرات دبیران", v.testimonials) { setV { copy(testimonials = it) } }
                                        SwitchRow("سوالات متداول", v.faqs) { setV { copy(faqs = it) } }
                                        SwitchRow("دعوت به اقدام پایانی", v.finalCta) { setV { copy(finalCta = it) } }
                                    }
                                }
                            }
                        }
                    }

                    item {
                        Button(
                            onClick = { save() },
                            enabled = !saving,
                            shape = RoundedCornerShape(16.dp),
                            modifier = Modifier.fillMaxWidth().height(50.dp)
                        ) {
                            Icon(Icons.Rounded.Save, null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(8.dp))
                            Text(if (saving) "در حال ذخیره..." else "ذخیره تنظیمات صفحه اصلی")
                        }
                        Spacer(Modifier.height(24.dp))
                    }
                }
            }
        }
    }
}

@Composable
private fun SwitchRow(label: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 2.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(label, style = MaterialTheme.typography.bodyMedium)
        Switch(checked = checked, onCheckedChange = onChange, colors = cmsSwitchColors())
    }
}

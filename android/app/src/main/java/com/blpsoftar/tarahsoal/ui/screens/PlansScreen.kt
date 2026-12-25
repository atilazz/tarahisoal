package com.blpsoftar.tarahsoal.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.WorkspacePremium
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.blpsoftar.tarahsoal.data.PlanInfo
import com.blpsoftar.tarahsoal.data.SessionState
import com.blpsoftar.tarahsoal.data.TarrahRepository
import com.blpsoftar.tarahsoal.ui.components.EduEmptyState
import com.blpsoftar.tarahsoal.ui.components.EduHeroBanner
import com.blpsoftar.tarahsoal.ui.components.EduLoadingBox
import com.blpsoftar.tarahsoal.ui.components.EduTagBadge
import com.blpsoftar.tarahsoal.ui.i18n.LocalAppStrings
import com.blpsoftar.tarahsoal.ui.theme.EduColors
import kotlinx.coroutines.launch

@Composable
fun PlansScreen(
    session: SessionState,
    repository: TarrahRepository
) {
    val s = LocalAppStrings.current
    val scope = rememberCoroutineScope()
    var plans by remember { mutableStateOf<List<PlanInfo>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    fun load() {
        loading = true
        errorMsg = null
        scope.launch {
            val res = repository.getPlans()
            loading = false
            res.onSuccess { plans = it }
                .onFailure { errorMsg = it.message }
        }
    }

    LaunchedEffect(Unit) { load() }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            EduHeroBanner(
                title = s.plansTitle,
                subtitle = s.plansSubtitle,
                badgeText = (session.user?.plan ?: "free").uppercase()
            )
        }

        when {
            loading -> item { EduLoadingBox(s.loading) }
            errorMsg != null -> item {
                EduEmptyState(
                    icon = Icons.Rounded.WorkspacePremium,
                    message = errorMsg!!,
                    actionLabel = s.retry,
                    onAction = { load() }
                )
            }
            else -> items(plans, key = { it.id }) { plan ->
                val isCurrent = session.user?.plan.equals(plan.id, ignoreCase = true)
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(24.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(
                        width = if (plan.featured || isCurrent) 2.dp else 1.dp,
                        color = when {
                            isCurrent -> EduColors.MintAccent
                            plan.featured -> EduColors.PrimaryBlue
                            else -> MaterialTheme.colorScheme.outline
                        }
                    )
                ) {
                    Column(modifier = Modifier.padding(20.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = plan.name,
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold
                            )
                            if (isCurrent) {
                                EduTagBadge(
                                    s.currentPlanBadge,
                                    EduColors.MintAccent.copy(alpha = 0.14f),
                                    EduColors.MintAccent
                                )
                            } else if (plan.featured) {
                                EduTagBadge(
                                    s.featuredPlanBadge,
                                    EduColors.BrightMagenta.copy(alpha = 0.14f),
                                    EduColors.BrightMagenta
                                )
                            }
                        }

                        Spacer(Modifier.height(8.dp))
                        Row(verticalAlignment = Alignment.Bottom) {
                            Text(
                                text = plan.priceDisplay,
                                style = MaterialTheme.typography.headlineSmall,
                                color = EduColors.PrimaryBlue,
                                fontWeight = FontWeight.Bold
                            )
                            Spacer(Modifier.width(8.dp))
                            Text(
                                text = "/ ${plan.period}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }

                        Spacer(Modifier.height(12.dp))
                        plan.features.forEach { feat ->
                            Row(
                                modifier = Modifier.padding(vertical = 3.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(
                                    Icons.Rounded.CheckCircle,
                                    contentDescription = null,
                                    tint = EduColors.MintAccent,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(Modifier.width(8.dp))
                                Text(feat, style = MaterialTheme.typography.bodyMedium)
                            }
                        }
                    }
                }
            }
        }

        item {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surfaceVariant
            ) {
                Text(
                    text = s.bazaarNote,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(14.dp)
                )
            }
        }
    }
}

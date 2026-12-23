import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../app/theme.dart';
import '../../core/models/work.dart';
import 'home_controller.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<HomeController>().load();
    });
  }

  @override
  Widget build(BuildContext context) {
    final home = context.watch<HomeController>();

    return Scaffold(
      body: RefreshIndicator(
        color: AmaniColors.forest,
        onRefresh: () => context.read<HomeController>().load(),
        child: CustomScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          slivers: [
            SliverAppBar(
              pinned: true,
              title: const Text('Amani'),
              actions: [
                if (home.state == HomeLoadState.loading)
                  const Padding(
                    padding: EdgeInsets.only(right: 16),
                    child: Center(
                      child: SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      ),
                    ),
                  ),
              ],
            ),
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'La création qui rassemble',
                      style: Theme.of(context).textTheme.headlineSmall,
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Musique, slam et poésie — écoute sans compte.',
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                            color: AmaniColors.muted,
                          ),
                    ),
                  ],
                ),
              ),
            ),
            ..._bodySlivers(context, home),
            const SliverToBoxAdapter(child: SizedBox(height: 32)),
          ],
        ),
      ),
    );
  }

  List<Widget> _bodySlivers(BuildContext context, HomeController home) {
    switch (home.state) {
      case HomeLoadState.idle:
      case HomeLoadState.loading:
        return [
          const SliverFillRemaining(
            hasScrollBody: false,
            child: Center(child: CircularProgressIndicator()),
          ),
        ];
      case HomeLoadState.error:
        return [
          SliverFillRemaining(
            hasScrollBody: false,
            child: _StatusPanel(
              icon: Icons.wifi_off_rounded,
              title: 'Connexion impossible',
              message: home.errorMessage ?? 'Erreur réseau.',
              actionLabel: 'Réessayer',
              onAction: () => context.read<HomeController>().load(),
            ),
          ),
        ];
      case HomeLoadState.empty:
        return [
          const SliverFillRemaining(
            hasScrollBody: false,
            child: _StatusPanel(
              icon: Icons.library_music_outlined,
              title: 'Aucune œuvre pour le moment',
              message:
                  'Les artistes validés peuvent publier depuis l’onglet Publier (web ou mobile bientôt).',
            ),
          ),
        ];
      case HomeLoadState.ready:
        return [
          if (home.featured.isNotEmpty) ...[
            const SliverToBoxAdapter(
              child: _SectionHeader(
                eyebrow: 'Sélection',
                title: 'Mises en avant',
              ),
            ),
            SliverList.builder(
              itemCount: home.featured.length,
              itemBuilder: (context, i) => WorkCard(work: home.featured[i]),
            ),
          ],
          const SliverToBoxAdapter(
            child: _SectionHeader(
              eyebrow: 'Nouveautés',
              title: 'Dernières publications',
            ),
          ),
          if (home.recent.isEmpty)
            const SliverToBoxAdapter(
              child: Padding(
                padding: EdgeInsets.symmetric(horizontal: 20, vertical: 8),
                child: Text(
                  'Pas encore de nouveautés.',
                  style: TextStyle(color: AmaniColors.muted),
                ),
              ),
            )
          else
            SliverList.builder(
              itemCount: home.recent.length,
              itemBuilder: (context, i) => WorkCard(work: home.recent[i]),
            ),
        ];
    }
  }
}

class _SectionHeader extends StatelessWidget {
  const _SectionHeader({required this.eyebrow, required this.title});

  final String eyebrow;
  final String title;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 20, 20, 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            eyebrow.toUpperCase(),
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: AmaniColors.bronze,
                  letterSpacing: 1.1,
                  fontWeight: FontWeight.w600,
                ),
          ),
          const SizedBox(height: 4),
          Text(title, style: Theme.of(context).textTheme.titleLarge),
        ],
      ),
    );
  }
}

class _StatusPanel extends StatelessWidget {
  const _StatusPanel({
    required this.icon,
    required this.title,
    required this.message,
    this.actionLabel,
    this.onAction,
  });

  final IconData icon;
  final String title;
  final String message;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(28),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(icon, size: 40, color: AmaniColors.forest),
          const SizedBox(height: 16),
          Text(
            title,
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.titleLarge,
          ),
          const SizedBox(height: 8),
          Text(
            message,
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                  color: AmaniColors.muted,
                ),
          ),
          if (actionLabel != null && onAction != null) ...[
            const SizedBox(height: 20),
            FilledButton(onPressed: onAction, child: Text(actionLabel!)),
          ],
        ],
      ),
    );
  }
}

class WorkCard extends StatelessWidget {
  const WorkCard({super.key, required this.work});

  final Work work;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 44,
                height: 44,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: AmaniColors.mist,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(
                  work.typeLabel.isNotEmpty ? work.typeLabel[0] : '?',
                  style: const TextStyle(
                    color: AmaniColors.forest,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      work.title,
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                            fontWeight: FontWeight.w600,
                          ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      work.artist.fullName,
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                    const SizedBox(height: 6),
                    Text(
                      [
                        work.typeLabel,
                        if (work.style != null && work.style!.trim().isNotEmpty)
                          work.style!.trim(),
                        if ((work.city ?? work.artist.city)?.isNotEmpty == true)
                          (work.city ?? work.artist.city)!,
                      ].join(' · '),
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: AmaniColors.muted,
                          ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

import 'package:flutter/material.dart';
import '../../core/constants/app_colors.dart';
import '../../services/location_service.dart';

class LocationDisabledCard extends StatelessWidget {
  final LocationStatus status;
  final VoidCallback onRetry;

  const LocationDisabledCard({
    super.key,
    required this.status,
    required this.onRetry,
  });

  @override
  Widget build(BuildContext context) {
    final bool isGpsOff = status == LocationStatus.serviceDisabled;
    final bool isPermanentlyDenied = status == LocationStatus.permissionPermanentlyDenied;

    final String title = isGpsOff
        ? 'Location Services Are Off'
        : isPermanentlyDenied
            ? 'Location Permission Required'
            : 'Location Permission Denied';

    final String message = isGpsOff
        ? 'ResQRoute requires device GPS to track your emergency journey and send real-time location alerts.'
        : 'ResQRoute needs location access to calculate routes and broadcast danger alerts to nearby vehicles.';

    final String buttonLabel = isGpsOff
        ? 'TURN ON LOCATION'
        : isPermanentlyDenied
            ? 'OPEN APP SETTINGS'
            : 'GRANT PERMISSION';

    final IconData icon = isGpsOff
        ? Icons.location_off_rounded
        : Icons.security_rounded;

    return Center(
      child: Container(
        margin: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(24),
          boxShadow: const [
            BoxShadow(
              color: Colors.black12,
              blurRadius: 20,
              offset: Offset(0, 10),
            )
          ],
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: AppColors.danger.withOpacity(0.1),
                shape: BoxShape.circle,
              ),
              child: Icon(
                icon,
                size: 40,
                color: AppColors.danger,
              ),
            ),
            const SizedBox(height: 16),
            Text(
              title,
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: AppColors.neutral900,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              message,
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 13,
                color: AppColors.neutral700,
                height: 1.4,
              ),
            ),
            const SizedBox(height: 24),
            SizedBox(
              width: double.infinity,
              height: 48,
              child: ElevatedButton.icon(
                onPressed: () async {
                  final locationService = LocationService();
                  if (isGpsOff) {
                    await locationService.openLocationSettings();
                  } else if (isPermanentlyDenied) {
                    await locationService.openAppSettings();
                  } else {
                    onRetry();
                  }
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                  elevation: 2,
                ),
                icon: Icon(
                  isGpsOff ? Icons.settings_remote_rounded : Icons.check_circle_rounded,
                  size: 20,
                ),
                label: Text(
                  buttonLabel,
                  style: const TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 14,
                    letterSpacing: 0.5,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 12),
            TextButton(
              onPressed: onRetry,
              child: Text(
                'Re-check Connection',
                style: TextStyle(
                  color: AppColors.neutral700,
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

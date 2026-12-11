"""Start Label Studio locally with error reporting (Sentry) and usage analytics switched off.

PowerShell cannot set an environment variable to an empty string (it deletes it), and
Label Studio only skips Sentry when SENTRY_DSN is set but empty - so we set it here.
"""
import os
import sys

os.environ.setdefault('LABEL_STUDIO_BASE_DATA_DIR', r'D:\tools\label-studio-data')
os.environ['LABEL_STUDIO_LOCAL_FILES_SERVING_ENABLED'] = 'true'
os.environ.setdefault('LABEL_STUDIO_LOCAL_FILES_DOCUMENT_ROOT', r'D:\tools\label-studio-data\videos')
os.environ['LABEL_STUDIO_DISABLE_SIGNUP_WITHOUT_LINK'] = 'true'
os.environ['SENTRY_DSN'] = ''
os.environ['FRONTEND_SENTRY_DSN'] = ''
os.environ['COLLECT_ANALYTICS'] = 'false'
# Local single-user tool: log in once, then stay logged in (core/settings/base.py MAX_SESSION_AGE,
# MAX_TIME_BETWEEN_ACTIVITY; defaults 14 / 5 days). 10 years each.
os.environ.setdefault('MAX_SESSION_AGE', str(10 * 365 * 24 * 3600))
os.environ.setdefault('MAX_TIME_BETWEEN_ACTIVITY', str(10 * 365 * 24 * 3600))

from label_studio.server import main  # noqa: E402

if __name__ == '__main__':
    sys.argv = ['label-studio', 'start', '--host', '127.0.0.1', '--port', '8080', '--no-browser'] + sys.argv[1:]
    sys.exit(main())

"""Package execution entry (`python -m ai_daily_studio`)."""
import sys
from .cli import main

if __name__ == "__main__":
    sys.exit(main())

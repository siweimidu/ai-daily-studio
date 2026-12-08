"""Package execution entry (`python -m feimao_daily`)."""
import sys
from .cli import main

if __name__ == "__main__":
    sys.exit(main())

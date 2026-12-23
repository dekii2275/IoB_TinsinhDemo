"""Fast end-of-chapter stills for visual layout inspection (Manim -s)."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from genome_demo.video.scenes import Scene01,Scene02,Scene03,Scene04,Scene05,Scene06,Scene07,Scene08,Scene09,Scene10


class Still:
    def finish(self):
        self.finished=True


class Polish01(Still,Scene01): pass
class Polish02(Still,Scene02): pass
class Polish03(Still,Scene03): pass
class Polish04(Still,Scene04): pass
class Polish05(Still,Scene05): pass
class Polish06(Still,Scene06): pass
class Polish07(Still,Scene07): pass
class Polish08(Still,Scene08): pass
class Polish09(Still,Scene09): pass
class Polish10(Still,Scene10): pass

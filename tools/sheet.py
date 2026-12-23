#!/usr/bin/env python3
# Contact sheet: python3 tools/sheet.py out.jpg cols height a.jpg b.jpg …
import sys, cv2, numpy as np
out, cols, H = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); ims = [cv2.imread(p) for p in sys.argv[4:]]
ims = [cv2.resize(i, (round(i.shape[1] * H / i.shape[0]), H), interpolation=cv2.INTER_AREA) for i in ims]
W = max(i.shape[1] for i in ims); ims = [cv2.copyMakeBorder(i, 4, 4, 4, W - i.shape[1] + 4, cv2.BORDER_CONSTANT, value=(255, 255, 255)) for i in ims]
rows = [np.hstack(ims[k:k + cols] + [np.full_like(ims[0], 255)] * (cols - len(ims[k:k + cols]))) for k in range(0, len(ims), cols)]
cv2.imwrite(out, np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 88])

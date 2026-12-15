# 3D figures for the build screen

One settings file (`figs.json`) and one command per figure. Needs Blender's `bpy` (5.x), OpenCV, SciPy, pyamg and Playwright.
The scripts expect to sit beside a `blender/venv` and write to `figs/<fig>/`; paths at the top of each file point at the repo.

    node masks.cjs rb                 # part masks from the figure's paint SVG
    python prep.py rb                 # shape, labels, the picture's own detail
    bash run.sh rb                    # textures, two Blender passes, game layers -> figs/rb/layers
    cp figs/rb/layers/*.webp public/fig3d/rb/
    node play.cjs RB 1280 800         # plays a build and screenshots it

The approved look (matte black kit, thin jersey creases, dark leather, shine levels) is the default in `textures.py`
and `layers.py`. A new figure is a new entry in `figs.json`: each SVG part gets a material and the trait slot that
colours it. The tight end is the receiver built thicker: `te_warp.py` then `tesvg.cjs`.

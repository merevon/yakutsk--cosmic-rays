"""Check the JavaScript laboratory against Astropy, SciPy and a NumPy timing inversion."""

import json
import subprocess
from pathlib import Path

import astropy.units as u
import numpy as np
from astropy.coordinates import FK5, TETE, AltAz, EarthLocation, SkyCoord
from astropy.time import Time
from astropy.utils import iers
from scipy.integrate import quad

iers.conf.auto_download = False
ROOT = Path(__file__).resolve().parents[1]


def column(theta, altitude=1.4):
    """Piecewise quadrature of the CORSIKA US standard atmosphere in km."""
    radius = 6371 + altitude
    mu = np.cos(np.radians(theta))

    def distance(h):
        return np.sqrt((6371 + h) ** 2 - radius**2 * (1 - mu**2)) - radius * mu

    values = [
        (4, 1222.6562, 9.9418638),
        (10, 1144.9069, 8.7815355),
        (40, 1305.5948, 6.3614304),
        (100, 540.1778, 7.7217016),
    ]
    total = 0.0
    start = 0.0
    for top, b, scale in values:

        def density(s, b=b, scale=scale):
            h = np.sqrt(radius**2 + s * s + 2 * s * mu * radius) - 6371
            return b / scale * np.exp(-h / scale)

        end = distance(top)
        total += quad(density, start, end)[0]
        start = end
    return total + (distance(112.8292) - start) * 1e-4


def check():
    js = """
    import {galacticFrame} from './src/observatory/epoch.mjs'
    import {localAt, arrays} from './src/observatory/geometry.mjs'
    import {atmospherePath} from './src/particle/model.mjs'
    import {generate,fitFront} from './src/observatory/reconstruction.mjs'
    const s={front:'plane',az:244,angle:38,layout:'tri',count:49,pitch:500,minimum:4,
        coreX:0,coreY:0,width:1000,threshold:3,energy:50,noise:10,seed:42,dead:30,method:'wls'}
    const rows=generate(s)
    const coords=[]
    for(const utc of ['2024-06-21T00:00','2025-01-01T17:00','2025-09-10T09:32'])
    for(const site of arrays('vertical'))for(const [a,d] of [[125,30],[15,-35],[319,79],[266.4,-28.94]]){
      coords.push({utc,site,gal:galacticFrame(utc).toGal({longitude:a,latitude:d}),...localAt(site,utc,a,d)})
    }
    const columns=[0,30,45,60,70,75,80].map(a=>[a,atmospherePath(a,1.4).depth])
    console.log(JSON.stringify({coords,columns,rows,fit:fitFront(rows,s)}))
    """
    web = json.loads(
        subprocess.check_output(
            ["node", "--input-type=module", "-e", js], cwd=ROOT, text=True
        )
    )
    errors = []
    gal_errors = []
    for row in web["coords"]:
        site = row["site"]
        time = Time(row["utc"], scale="utc")
        where = EarthLocation.from_geodetic(
            site["longitude"] * u.deg, site["latitude"] * u.deg, site["altitude"] * u.km
        )
        # Apparent equator with true sidereal time provides an independent accuracy envelope.
        p = SkyCoord(
            ra=row["ra"] * u.deg,
            dec=row["dec"] * u.deg,
            frame=TETE(obstime=time, location=where),
        )
        frame = AltAz(obstime=time, location=where, pressure=0 * u.hPa)
        target = SkyCoord(az=row["az"] * u.deg, alt=row["alt"] * u.deg, frame=frame)
        fk = SkyCoord(
            ra=row["ra"] * u.deg, dec=row["dec"] * u.deg, frame=FK5(equinox=time)
        )
        app = SkyCoord(
            l=row["gal"]["longitude"] * u.deg,
            b=row["gal"]["latitude"] * u.deg,
            frame="galactic",
        )
        gal_errors.append(fk.galactic.separation(app).deg)
        errors.append(p.transform_to(frame).separation(target).deg)
    depths = [[a, v, column(a)] for a, v in web["columns"]]
    err = max(abs(v - w) for a, v, w in depths)
    events = [r for r in web["rows"] if r["on"]]
    matrix = np.array([[r["x"], r["y"], 1] for r in events])
    y = np.array([r["time"] for r in events])
    sigma = np.array([r["sigma"] for r in events])
    east, north, _ = (
        -0.299792458
        * np.linalg.lstsq(matrix / sigma[:, None], y / sigma, rcond=None)[0]
    )
    fit_error = max(
        abs(np.degrees(np.arcsin(np.hypot(east, north))) - web["fit"]["theta"]),
        abs(np.degrees(np.arctan2(east, north)) % 360 - web["fit"]["az"]),
    )
    assert max(errors) < 0.01, max(errors)
    assert max(gal_errors) < 0.001, max(gal_errors)
    assert err < 0.3, depths
    assert fit_error < 1e-8, fit_error
    return {
        "max_galactic_deg": max(gal_errors),
        "n_directions": len(errors),
        "max_astropy_deg": max(errors),
        "columns_js_vs_quad": depths,
        "max_column_g_cm2": err,
        "max_planar_wls_difference_deg": fit_error,
    }


if __name__ == "__main__":
    print(json.dumps(check(), indent=2))

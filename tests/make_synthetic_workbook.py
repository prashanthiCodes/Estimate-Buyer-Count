"""Writes a SYNTHETIC workbook with the layout described in the project brief, to test the loader.
Tract figures are random splits. They are not North Lawndale data and must never be published."""
import random, statistics, sys
import openpyxl
random.seed(7)
out = sys.argv[1]; variant = sys.argv[2] if len(sys.argv) > 2 else 'a'
T = ['17031290900','17031291200','17031291600','17031292200','17031292400','17031292500','17031838600','17031838700','17031841500','17031843000','17031843100','17031843300','17031843400','17031844700']
def split(n, k=14, w=None):
    w = w or [random.uniform(.3, 2) for _ in range(k)]; v = [int(n*x/sum(w)) for x in w]
    for i in range(n - sum(v)): v[i % k] += 1
    return v
suf = ['LT_25K','25K_50K','50K_75K','75K_100K','100K_More']
own = [split(n) for n in (372,577,593,448,1287)]; ren = [split(n) for n in (3773,2137,1363,767,990)]
wb = openpyxl.Workbook(); ws = wb.active; ws.title = 'ACS_2024_14_Tracts'
head = ['GEOID','NAME','Tot_HH_E','Own_HH_E','Rent_HH_E'] + [f'Own_HH_Inc_{s}_E' for s in suf] + [f'Rent_HH_Inc_{s}_E' for s in suf]
head += [f'Other_Var_{i}_E' for i in range(222 - len(head))]; ws.append(head)
for i, g in enumerate(T):
    o = [b[i] for b in own]; r = [b[i] for b in ren]
    ws.append([int(g) if variant == 'b' else g, f'Census Tract {g[5:9]} & "x" <y>', sum(o)+sum(r), sum(o), sum(r)] + o + r + [random.randint(0, 999) for _ in range(222-15)])
if variant == 'c': ws.cell(row=3, column=6).value = None      # a missing income count
def sales(n, lo, hi): return [(T[i], random.randrange(lo, hi, 500)) for i, c in enumerate(split(n, w=[.05 if j == 0 else random.uniform(.3, 2) for j in range(14)])) for _ in range(c)]
recs = {'sf': sales(134, 60000, 420000), 'u2': sales(544, 80000, 480000), 'u34': sales(243, 120000, 620000)}
s1 = wb.create_sheet('SFH_Sales'); s1.append(['PIN','Doc_Year','hp','House_Units','TRACT_FIPS_2020'])
for g, p in recs['sf']: s1.append(['16-00-000', random.randint(2020, 2024), p, 1, g])
s2 = wb.create_sheet('TwoFour_Sales'); s2.append(['PIN','Doc_Year','hp','House_Units','TRACT_FIPS_2020'])
for k in ('u2', 'u34'):
    for g, p in recs[k]: s2.append(['16-00-000', random.randint(2020, 2024), p, 2 if k == 'u2' else random.choice((3, 4)), int(g)])
tl = wb.create_sheet('Tract_List'); tl.append(['GEOID']); [tl.append([g]) for g in T]
wb.create_sheet('Read_Me').append(['Synthetic test workbook'])
m = wb.create_sheet('2020_2024_Tract_Median_Prices')
if variant == 'b':
    m.append(['North Lawndale medians']); m.append(['Tract','Single Family',None,'Two Unit',None,'Three-Four Unit',None]); m.append([None] + ['Number of Sales','Median Price']*3)
else:
    m.append(['GEOID','SFH_Count_2020_2024','SFH_Median_2020_2024','TwoUnit_Count_2020_2024','TwoUnit_Median_2020_2024','ThreeFour_Count_2020_2024','ThreeFour_Median_2020_2024'])
for g in T:
    row = [g]
    for k in ('sf', 'u2', 'u34'):
        v = [p for t, p in recs[k] if t == g]; row += [len(v), statistics.median(v) if v else None]
    if variant == 'c' and g == T[3]: row[4] += 5000               # a deliberate discrepancy
    m.append(row)
wb.save(out)

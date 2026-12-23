# Генератор людей

`people.py` описує кожного персонажа (вік, статура, риси обличчя, шкіра, борода, одяг, шапка).
`ao.py` рахує тіні у складках (`ao.npy`), `make.py` збирає з цього `game/assets/people.b64.txt`.

Дані: npm-пакет `ara3d-data` 1.4.0 (моделі MakeHuman, ліцензія CC0). Розпакуй його тут і зроби посилання `A` на `package/assets`,
створи теку `sv`, потім: `pip install numpy pillow scipy` і `python3 make.py ../../game/assets/people.b64.txt`.

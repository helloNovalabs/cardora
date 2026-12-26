(module
  (memory (export "m") 1 2048)
  ;; premier tri : pour n cartes de K octets, le produit de leurs 32 premiers nombres avec q (32 entiers de 16 bits)
  (func (export "sort") (param $x i32) (param $n i32) (param $K i32) (param $q i32) (param $o i32)
    (local $a v128) (local $b v128) (local $c v128) (local $d v128) (local $s v128) (local $u v128) (local $v v128)
    (local.set $a (v128.load (local.get $q))) (local.set $b (v128.load offset=16 (local.get $q)))
    (local.set $c (v128.load offset=32 (local.get $q))) (local.set $d (v128.load offset=48 (local.get $q)))
    (block $end (loop $l
      (br_if $end (i32.eqz (local.get $n)))
      (local.set $u (v128.load (local.get $x))) (local.set $v (v128.load offset=16 (local.get $x)))
      (local.set $s (i32x4.add
        (i32x4.add (i32x4.dot_i16x8_s (i16x8.extend_low_i8x16_s (local.get $u)) (local.get $a)) (i32x4.dot_i16x8_s (i16x8.extend_high_i8x16_s (local.get $u)) (local.get $b)))
        (i32x4.add (i32x4.dot_i16x8_s (i16x8.extend_low_i8x16_s (local.get $v)) (local.get $c)) (i32x4.dot_i16x8_s (i16x8.extend_high_i8x16_s (local.get $v)) (local.get $d)))))
      (local.set $s (i32x4.add (local.get $s) (i8x16.shuffle 8 9 10 11 12 13 14 15 0 1 2 3 4 5 6 7 (local.get $s) (local.get $s))))
      (i32.store (local.get $o) (i32.add (i32x4.extract_lane 0 (local.get $s)) (i32x4.extract_lane 1 (local.get $s))))
      (local.set $x (i32.add (local.get $x) (local.get $K))) (local.set $o (i32.add (local.get $o) (i32.const 4))) (local.set $n (i32.sub (local.get $n) (i32.const 1)))
      (br $l))))
  ;; l'empreinte d'une grille : K lignes de D nombres (D multiple de 8) fois c
  (func (export "print") (param $w i32) (param $K i32) (param $D i32) (param $c i32) (param $o i32)
    (local $j i32) (local $p i32) (local $s v128) (local $t v128)
    (block $end (loop $l
      (br_if $end (i32.eqz (local.get $K)))
      (local.set $j (local.get $D)) (local.set $p (local.get $c)) (local.set $s (v128.const f32x4 0 0 0 0)) (local.set $t (v128.const f32x4 0 0 0 0))
      (loop $m
        (local.set $s (f32x4.add (local.get $s) (f32x4.mul (v128.load (local.get $w)) (v128.load (local.get $p)))))
        (local.set $t (f32x4.add (local.get $t) (f32x4.mul (v128.load offset=16 (local.get $w)) (v128.load offset=16 (local.get $p)))))
        (local.set $w (i32.add (local.get $w) (i32.const 32))) (local.set $p (i32.add (local.get $p) (i32.const 32)))
        (br_if $m (local.tee $j (i32.sub (local.get $j) (i32.const 8)))))
      (local.set $s (f32x4.add (local.get $s) (local.get $t)))
      (f32.store (local.get $o) (f32.add (f32.add (f32x4.extract_lane 0 (local.get $s)) (f32x4.extract_lane 1 (local.get $s))) (f32.add (f32x4.extract_lane 2 (local.get $s)) (f32x4.extract_lane 3 (local.get $s)))))
      (local.set $o (i32.add (local.get $o) (i32.const 4))) (local.set $K (i32.sub (local.get $K) (i32.const 1)))
      (br $l)))))

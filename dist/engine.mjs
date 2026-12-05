export function parseNumber(raw, label) {
  const value = String(raw).trim().replace('.', ',');
  if (!/^\d+(,\d+)?$/.test(value)) throw new Error(`${label}: digite um número positivo ou zero, usando vírgula para os decimais.`);
  const [whole, fraction = ''] = value.split(',');
  if ((whole + fraction).length > 9 || fraction.length > 6) throw new Error(`${label}: use até 9 algarismos no total e até 6 casas decimais.`);
  return { value: BigInt(whole + fraction), scale: fraction.length, text: BigInt(whole).toString() + (fraction ? ',' + fraction : '') };
}

export function divisionSteps(aRaw, bRaw, limit = 12) {
  const a = parseNumber(aRaw, 'Dividendo'), b = parseNumber(bRaw, 'Divisor');
  if (b.value === 0n) throw new Error('Não podemos dividir por zero. Escolha um divisor maior que zero.');
  const scale = Math.max(a.scale, b.scale);
  const n = a.value * 10n ** BigInt(scale - a.scale), d = b.value * 10n ** BigInt(scale - b.scale);
  const digits = n.toString(), steps = [];
  const s = { dividend: digits, divisor: d.toString(), originalA: a.text, originalB: b.text, displayOriginal: !!scale, quotient: '', rows: [], active: null, comma: false, zeros: 0, phase: 'setup', title: '', text: '', equation: '', tip: '', done: false, repeatStart: null, approximate: false };
  function emit(phase, title, text, equation = '', tip = '') {
    Object.assign(s, { phase, title, text, equation, tip });
    steps.push(structuredClone(s));
  }
  emit('setup', 'Vamos montar a conta?', `O dividendo é ${a.text}: o número que vamos dividir. O divisor é ${b.text}: por quanto vamos dividir. O resultado, chamado quociente, vai ficar abaixo do divisor.`, `${a.text} ÷ ${b.text}`, 'Toque em Próximo para fazer uma etapa de cada vez.');
  if (scale) {
    s.displayOriginal = false;
    emit('normalize', 'Primeiro, tire as vírgulas', `Multiplicamos os dois números por ${10n ** BigInt(scale)}. A divisão fica equivalente: o resultado não muda. Agora podemos calcular com números inteiros na chave.`, `${a.text} ÷ ${b.text} = ${n} ÷ ${d}`);
  }
  let index = 0, chunk = BigInt(digits[0]);
  while (chunk < d && index < digits.length - 1) chunk = chunk * 10n + BigInt(digits[++index]);
  s.active = { kind: 'top', start: 0, end: index };
  emit('select', 'Escolha por onde começar', index ? `O primeiro algarismo sozinho é menor que ${d}. Juntamos os algarismos da esquerda até formar ${chunk}. Vamos dividir esse número.` : `Começamos pelo ${chunk}, à esquerda do dividendo.`, `${chunk} ÷ ${d}`, chunk < d ? `Como ${chunk} é menor que ${d}, começaremos com zero no quociente.` : 'Sempre começamos pela esquerda.');
  let decimal = false, decimalCount = 0, remainder = 0n;
  const seen = new Map();
  while (true) {
    const q = chunk / d, product = q * d;
    s.quotient += q.toString();
    s.active = { kind: 'quotient' };
    emit('divide', `Quantas vezes o ${d} cabe?`, `${d} cabe ${q} ${q === 1n ? 'vez' : 'vezes'} em ${chunk}, sem ultrapassar. Escrevemos ${q} no quociente.`, `${d} × ${q} = ${product}`, q === 0n ? 'O zero também ocupa uma posição. Não podemos pular esse algarismo!' : `Mais uma vez daria ${d * (q + 1n)}, que passa de ${chunk}.`);
    s.rows.push({ kind: 'product', value: product.toString(), end: index });
    s.active = { kind: 'row', index: s.rows.length - 1 };
    emit('multiply', 'Agora, multiplique', `Multiplicamos ${q} por ${d} e escrevemos ${product} abaixo de ${chunk}, alinhando os algarismos à direita.`, `${q} × ${d} = ${product}`);
    remainder = chunk - product;
    s.rows.push({ kind: 'remainder', value: remainder.toString(), end: index });
    s.active = { kind: 'row', index: s.rows.length - 1 };
    emit('subtract', 'Subtraia e veja o que sobrou', `Tiramos ${product} de ${chunk}. Sobram ${remainder}.`, `${chunk} − ${product} = ${remainder}`, remainder === 0n ? 'Resto zero! Ainda vamos conferir se há algum algarismo para baixar.' : `A sobra precisa ser menor que o divisor ${d}.`);
    if (!decimal && index < digits.length - 1) {
      index++;
      const next = digits[index];
      chunk = remainder * 10n + BigInt(next);
      s.rows[s.rows.length - 1] = { kind: 'remainder', value: remainder.toString() + next, end: index, brought: true };
      emit('bring', `Baixe o próximo algarismo: ${next}`, `Trazemos o ${next} para o lado da sobra ${remainder}. Agora temos ${chunk} para dividir por ${d}.`, `${chunk} ÷ ${d}`, 'Dividir, multiplicar, subtrair e baixar: vamos repetir o caminho.');
      continue;
    }
    if (remainder === 0n) {
      s.done = true; s.active = null;
      emit('done', 'Pronto! A conta fechou.', `Não há mais algarismos para baixar e o resto é zero. O resultado de ${a.text} dividido por ${b.text} é ${s.quotient}.`, `${a.text} ÷ ${b.text} = ${s.quotient}`, 'Quer conferir como chegou aqui? Use Voltar ou Recomeçar.');
      break;
    }
    if (!decimal) {
      s.comma = true; s.quotient += ','; decimal = true; s.active = { kind: 'comma' };
      emit('comma', 'Chegou a hora da vírgula!', `Acabaram os algarismos, mas sobraram ${remainder}. Colocamos uma vírgula no quociente para continuar com as partes menores que uma unidade.`, `Quociente: ${s.quotient}`, 'No dividendo, também vamos escrever a vírgula e acrescentar zeros. Isso não muda seu valor.');
    } else if (seen.has(remainder.toString())) {
      s.done = true; s.active = null; s.repeatStart = seen.get(remainder.toString());
      const block = s.quotient.split(',')[1].slice(s.repeatStart);
      emit('repeat', 'Olha só: os algarismos se repetem!', `A sobra ${remainder} já apareceu. Por isso, o bloco ${block} vai se repetir para sempre. É uma dízima periódica. A barrinha marca a parte que se repete.`, `${a.text} ÷ ${b.text} = ${s.quotient}…`, 'Essa divisão não termina com resto zero. As reticências indicam que ela continua.');
      break;
    }
    if (decimalCount >= limit) {
      s.done = true; s.active = null; s.approximate = true;
      emit('limit', 'A divisão ainda continua', `Mostramos ${limit} casas decimais e ainda há uma sobra. O número exibido é uma aproximação por truncamento: paramos de escrever, sem arredondar.`, `${a.text} ÷ ${b.text} ≈ ${s.quotient}…`, 'O símbolo ≈ significa “aproximadamente igual”.');
      break;
    }
    seen.set(remainder.toString(), decimalCount);
    decimalCount++; index++; s.zeros++; chunk = remainder * 10n;
    s.rows[s.rows.length - 1] = { kind: 'remainder', value: remainder.toString() + '0', end: index, brought: true };
    s.active = { kind: 'row', index: s.rows.length - 1 };
    emit('zero', 'Acrescente um zero e continue', `Acrescentamos um zero à direita da sobra ${remainder}, formando ${chunk}. Agora calculamos o próximo algarismo depois da vírgula.`, `${chunk} ÷ ${d}`, decimalCount === 1 ? 'A primeira casa depois da vírgula representa os décimos.' : `Estamos calculando a ${decimalCount}ª casa decimal.`);
  }
  return steps;
}

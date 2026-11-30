import { NextRequest, NextResponse } from 'next/server';
import dns from 'node:dns';

/**
 * Lista extensa (+150 dominios) de proveedores de correos desechables / temporales bloqueados
 */
const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
  'cool.fr.nf',
  'jetable.fr.nf',
  'courriel.fr.nf',
  'moncourrier.fr.nf',
  'monemail.fr.nf',
  'monmail.fr.nf',
  'tempmail.com',
  'temp-mail.org',
  'temp-mail.io',
  'temp-mail.ru',
  'tempmailo.com',
  'tempmailaddress.com',
  'tempail.com',
  'tempinbox.com',
  'tmpmail.net',
  'tmpmail.org',
  'guerrillamail.com',
  'guerrillamail.net',
  'guerrillamail.org',
  'guerrillamail.biz',
  'guerrillamail.de',
  'guerrillamailblock.com',
  'sharklasers.com',
  'grr.la',
  'pokemail.net',
  'spam4.me',
  '10minutemail.com',
  '10minutemail.net',
  '10minutemail.org',
  '10minutemail.co.za',
  'mailinator.com',
  'mailinator.net',
  'mailinator.org',
  'mailinator2.com',
  'mailinater.com',
  'mailin8r.com',
  'mailnator.com',
  'trashmail.com',
  'trashmail.net',
  'trashmail.org',
  'trashmail.me',
  'trashmail.de',
  'trash-mail.com',
  'getnada.com',
  'nada.email',
  'nada.ltd',
  'dispostable.com',
  'fakeinbox.com',
  'fakemail.net',
  'emailfake.com',
  'generator.email',
  'mintemail.com',
  'emailondeck.com',
  'throwawaymail.com',
  'burnermail.io',
  'mohmal.com',
  'crazymailing.com',
  'maildrop.cc',
  'mailnesia.com',
  'harakirimail.com',
  'mailcatch.com',
  'mytemp.email',
  'incognitomail.org',
  'jetable.org',
  'mailexpire.com',
  'mailforspam.com',
  'mailnull.com',
  'mailsac.com',
  'mailtemp.info',
  'meltmail.com',
  'moakt.com',
  'mt2015.com',
  'mt2009.com',
  'nowmymail.com',
  'pookmail.com',
  'proxymail.eu',
  'rcpt.at',
  'safetymail.info',
  'sandelf.de',
  'selfdestructingmail.com',
  'sendspamhere.com',
  'shiftmail.com',
  'skeefmail.com',
  'slopsbox.com',
  'smellfear.com',
  'snakemail.com',
  'sneakemail.com',
  'sofort-mail.de',
  'sogetthis.com',
  'soodonims.com',
  'spam.la',
  'spamavert.com',
  'spambob.com',
  'spambog.com',
  'spambox.us',
  'spamcannon.com',
  'spamcero.com',
  'spamcorptastic.com',
  'spamcowboy.com',
  'spamday.com',
  'spamex.com',
  'spamfree24.org',
  'spamgourmet.com',
  'spamherelots.com',
  'spamhole.com',
  'spaminator.de',
  'spammotel.com',
  'wegwerfmail.de',
  'wegwerfmail.net',
  'wegwerfmail.org',
  'dropmail.me',
  'binkmail.com',
  'bobmail.info',
  'chammy.info',
  'devnullmail.com',
  'dodgit.com',
  'dontreg.com',
  'e4ward.com',
  'emailias.com',
  'emailigo.de',
  'emailinfive.com',
  'emailmiser.com',
  'emailsensei.com',
  'emailtemporario.com.br',
  'emailwarden.com',
  'emailxfer.com',
  'emz.net',
  'enterto.com',
  'ephemail.net',
  'etranquil.com',
  'explodemail.com',
  'filzmail.com',
  'fizmail.com',
  'fr33mail.info',
  'get1mail.com',
  'get2mail.fr',
  'getairmail.com',
  'getonemail.com',
  'ghosttexter.de',
  'gishpuppy.com',
  'greensloth.com',
  'haltospam.com',
  'hatespam.org',
  'hidemail.de',
  'hochsitze.com',
  'hulapla.de',
  'ieatspam.eu',
  'ihateyoualot.info',
  'iheartspam.org',
  'imails.info',
  'inboxalias.com',
  'inboxclean.com',
  'inboxclean.org',
  'instant-mail.de',
  'ipoo.org',
  'kasmail.com',
  'kaspop.com',
  'keepmymail.com',
  'killmail.com',
  'killmail.net',
  'klassmaster.com',
  'klzlk.com',
  'koszmail.pl',
  'kurzepost.de',
  'letthemeatspam.com',
  'lhsdv.com',
  'lifebyfood.com',
  'link2mail.net',
  'litedrop.com',
  'lookugly.com',
  'lortemail.dk',
  'lr78.com',
  'm4ilweb.info',
  'maboard.com',
  'mail-temporaire.fr',
  'mail2rss.org',
  'mail333.com',
  'mail4trash.com',
  'mailbidon.com',
  'mailblocks.com',
  'mailbucket.org',
  'mailcat.biz',
  'mailde.de',
  'mailde.info',
  'maildx.com',
  'maileater.com',
  'maileimer.de',
  'mailincubator.com',
  'mailismagic.com',
  'mailmate.com',
  'mailme.ir',
  'mailme.lv',
  'mailmetrash.com',
  'mailmoat.com',
  'mailorg.org',
  'mailpick.biz',
  'mailproxsy.com',
  'mailquack.com',
  'mailrock.biz',
  'mailshell.com',
  'mailsiphon.com',
  'mailslite.com',
  'mailtothis.com',
  'mailzilla.com',
  'manybrain.com',
  'mbx.cc',
  'meinspamschutz.de',
  'messagebeamer.de',
  'mierdamail.com',
  'moburl.com',
  'mycleaninbox.net',
  'mypartyclip.de',
  'myphantomemail.com',
  'myspamless.com',
  'mytrashmail.com',
]);

const DISPOSABLE_KEYWORD_REGEX =
  /(tempmail|temp-mail|trashmail|guerrillamail|mailinator|10minutemail|yopmail|throwaway|fakeinbox|disposable|burnermail|sharklasers|maildrop|getnada|mohmal|crazymailing|wegwerf)/i;

const STRICT_RFC_EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

function isDisposableDomain(domain: string): boolean {
  const lower = domain.toLowerCase();
  if (DISPOSABLE_EMAIL_DOMAINS.has(lower)) return true;
  if (DISPOSABLE_KEYWORD_REGEX.test(lower)) return true;

  // Verificar si es subdominio de algún dominio desechable de la lista
  const parts = lower.split('.');
  if (parts.length > 2) {
    const rootDomain = parts.slice(-2).join('.');
    if (DISPOSABLE_EMAIL_DOMAINS.has(rootDomain)) return true;
  }

  return false;
}

async function resolveDomainMxWithTimeout(
  domain: string,
  timeoutMs = 4000
): Promise<{ hasMx: boolean; mxRecords: string[]; dnsErrorCode?: string }> {
  try {
    const mxPromise = dns.promises.resolveMx(domain);
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('DNS_TIMEOUT')), timeoutMs)
    );

    const records = await Promise.race([mxPromise, timeoutPromise]);
    const validRecords = (records || [])
      .filter((r) => r && r.exchange && r.exchange.trim().length > 0)
      .sort((a, b) => a.priority - b.priority)
      .map((r) => r.exchange);

    return {
      hasMx: validRecords.length > 0,
      mxRecords: validRecords.slice(0, 3),
    };
  } catch (err) {
    const code = (err as { code?: string })?.code || (err as Error)?.message;
    return {
      hasMx: false,
      mxRecords: [],
      dnsErrorCode: code,
    };
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawEmail = typeof body.email === 'string' ? body.email.trim() : '';

    if (!rawEmail || !STRICT_RFC_EMAIL_REGEX.test(rawEmail)) {
      return NextResponse.json(
        {
          valid: false,
          reason: 'formato_invalido',
          error:
            'El formato del correo electrónico no cumple con el estándar RFC (ej. usuario@zacatepec.tecnm.mx).',
        },
        { status: 400 }
      );
    }

    const [localPart, rawDomain] = rawEmail.toLowerCase().split('@');
    const domain = rawDomain.trim();

    if (localPart.length < 2 || domain.length < 4 || !domain.includes('.')) {
      return NextResponse.json(
        {
          valid: false,
          reason: 'formato_invalido',
          error: 'El usuario o dominio del correo electrónico es demasiado corto.',
        },
        { status: 400 }
      );
    }

    // 1. Bloqueo estricto de correos temporales / desechables
    if (isDisposableDomain(domain)) {
      return NextResponse.json(
        {
          valid: false,
          isDisposable: true,
          reason: 'correo_desechable',
          error: `El dominio "@${domain}" pertenece a un proveedor de correo temporal o desechable. Regístrate con tu correo institucional (@*.tecnm.mx / @*.edu.mx) o un correo personal real.`,
        },
        { status: 422 }
      );
    }

    // 2. Clasificación Institucional (TecNM / Universitario vs Personal)
    const isTecNM =
      domain === 'tecnm.mx' || domain.endsWith('.tecnm.mx');
    const isUniversityEdu =
      isTecNM ||
      domain.endsWith('.edu.mx') ||
      domain.endsWith('.edu') ||
      domain.endsWith('.edu.co') ||
      domain.endsWith('.edu.ar') ||
      domain.endsWith('.edu.pe') ||
      domain.endsWith('.edu.es');

    // 3. Verificación Real de Registros DNS MX
    const mxResult = await resolveDomainMxWithTimeout(domain);

    if (!mxResult.hasMx) {
      // Si el error fue específicamente ENOTFOUND o ENODATA o 0 registros MX, el dominio no existe o no recibe correo
      return NextResponse.json(
        {
          valid: false,
          hasMx: false,
          reason: 'dominio_sin_mx',
          error: `El dominio "@${domain}" no existe o no cuenta con servidores de correo activos (registros DNS MX no encontrados). Verifica que hayas escrito bien tu correo.`,
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      valid: true,
      email: rawEmail.toLowerCase(),
      domain,
      hasMx: true,
      mxServers: mxResult.mxRecords,
      isInstitutional: isUniversityEdu,
      isTecNM,
      categoryLabel: isTecNM
        ? 'Correo Institucional Oficial TecNM'
        : isUniversityEdu
        ? 'Correo Institucional Universitario'
        : 'Correo Personal con Servidor MX Verificado',
    });
  } catch (error) {
    console.error('[VALIDATE_EMAIL_ERROR]:', error);
    return NextResponse.json(
      {
        valid: false,
        error: 'No se pudo verificar el dominio del correo electrónico.',
      },
      { status: 500 }
    );
  }
}
